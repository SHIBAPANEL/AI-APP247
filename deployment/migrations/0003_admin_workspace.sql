-- BITKERN AI migration 0003: admin workspace.
-- Adds member account status (active/suspended/banned), a manual balance
-- adjustment ledger, and admin-only RPCs that enforce the admin role inside
-- the database. Safe to run once on a backend where 0000-0002 are applied.

-- Member account status: active (default), suspended, banned.
alter table public.profiles add column if not exists status text not null default 'active';

-- Manual balance adjustments made by admins (credit/debit with reason).
create table if not exists public.wallet_adjustments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id),
  admin_id uuid not null,
  direction text not null check (direction in ('credit', 'debit')),
  amount numeric not null,
  asset text not null default 'USDT',
  reason text not null,
  created_at timestamptz not null default now()
);
GRANT SELECT ON public.wallet_adjustments TO authenticated;
GRANT ALL ON public.wallet_adjustments TO service_role;
ALTER TABLE public.wallet_adjustments ENABLE ROW LEVEL SECURITY;

drop policy if exists "members read own adjustments" on public.wallet_adjustments;
create policy "members read own adjustments" on public.wallet_adjustments
  for select to authenticated using (user_id = auth.uid());
drop policy if exists "admins read all adjustments" on public.wallet_adjustments;
create policy "admins read all adjustments" on public.wallet_adjustments
  for select to authenticated using (public.has_role(auth.uid(), 'admin'));

-- Admin suspends, bans or reinstates a member account.
create or replace function public.admin_set_status(_user_id uuid, _status text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null or not public.has_role(auth.uid(), 'admin') then raise exception 'Forbidden'; end if;
  if _status not in ('active', 'suspended', 'banned') then return false; end if;
  if _user_id = auth.uid() and _status <> 'active' then return false; end if;
  if not exists (select 1 from public.profiles where id = _user_id) then return false; end if;
  update public.profiles set status = _status, updated_at = now() where id = _user_id;
  insert into public.admin_audit (actor_id, action, target)
    values (auth.uid(), 'set_status:' || _status, _user_id::text);
  return true;
end
$$;
revoke all on function public.admin_set_status(uuid, text) from public, anon;
grant execute on function public.admin_set_status(uuid, text) to authenticated;

-- Admin manually credits or debits a member's recorded balance.
create or replace function public.admin_adjust_balance(_user_id uuid, _direction text, _amount numeric, _asset text, _reason text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  new_id uuid;
begin
  if auth.uid() is null or not public.has_role(auth.uid(), 'admin') then raise exception 'Forbidden'; end if;
  if _direction not in ('credit', 'debit') then return 'bad_direction'; end if;
  if _amount is null or _amount <= 0 or _amount > 1000000000 then return 'bad_amount'; end if;
  if length(trim(coalesce(_reason, ''))) < 3 then return 'reason_required'; end if;
  if not exists (select 1 from public.profiles where id = _user_id) then return 'not_found'; end if;
  insert into public.wallet_adjustments (user_id, admin_id, direction, amount, asset, reason)
    values (_user_id, auth.uid(), _direction, _amount, left(coalesce(nullif(trim(_asset), ''), 'USDT'), 20), left(trim(_reason), 500))
    returning id into new_id;
  insert into public.admin_audit (actor_id, action, target)
    values (auth.uid(), 'adjust_' || _direction, _user_id::text);
  return new_id::text;
end
$$;
revoke all on function public.admin_adjust_balance(uuid, text, numeric, text, text) from public, anon;
grant execute on function public.admin_adjust_balance(uuid, text, numeric, text, text) to authenticated;

-- BITKERN AI member platform: accounts, console records, referrals, administration.
-- No rows are seeded: every member starts empty.

-- 1. Application roles. Kept in their own table, never on the profile row.
create type public.app_role as enum ('nano', 'alpha', 'admin');

-- 2. Member profiles -------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  referral_code text not null unique,
  referred_by uuid references public.profiles(id) on delete set null,
  preferred_network text,
  wallet_address text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
GRANT SELECT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- 3. Roles table -----------------------------------------------------------
create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  role public.app_role not null,
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;

-- 4. Role check used by every admin policy. Security definer so policies do
--    not recurse into the table they guard.
create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.user_roles where user_id = _user_id and role = _role
  )
$$;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;

-- 5. Profile policies ------------------------------------------------------
create policy "members read own profile" on public.profiles
  for select to authenticated using (id = auth.uid());
create policy "members update own profile" on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
create policy "admins read all profiles" on public.profiles
  for select to authenticated using (public.has_role(auth.uid(), 'admin'));

create policy "members read own roles" on public.user_roles
  for select to authenticated using (user_id = auth.uid());
create policy "admins read all roles" on public.user_roles
  for select to authenticated using (public.has_role(auth.uid(), 'admin'));

-- 6. Profile + default role are created with the account ------------------
create or replace function public.new_member_profile()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  code text;
begin
  code := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
  insert into public.profiles (id, display_name, referral_code)
    values (new.id, nullif(split_part(coalesce(new.email, ''), '@', 1), ''), code);
  insert into public.user_roles (user_id, role) values (new.id, 'nano');
  return new;
end
$$;
create trigger on_member_created after insert on auth.users
  for each row execute function public.new_member_profile();

-- 7. A member's referral link is fixed, and lineage is set only once.
create or replace function public.protect_profile_identity()
returns trigger
language plpgsql
as $$
begin
  if new.referral_code is distinct from old.referral_code then
    new.referral_code := old.referral_code;
  end if;
  if new.referred_by is distinct from old.referred_by
     and coalesce(current_setting('bitkern.allow_referral', true), '') <> 'on' then
    new.referred_by := old.referred_by;
  end if;
  new.updated_at := now();
  return new;
end
$$;
create trigger profiles_protect_identity before update on public.profiles
  for each row execute function public.protect_profile_identity();

-- Joining under someone is a lookup by code, so the profile table itself
-- never has to be readable across members.
create or replace function public.apply_referral_code(_code text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  referrer uuid;
begin
  select id into referrer
    from public.profiles
    where referral_code = upper(trim(coalesce(_code, '')))
    limit 1;
  if referrer is null or referrer = auth.uid() then
    return false;
  end if;
  if exists (select 1 from public.profiles where id = auth.uid() and referred_by is not null) then
    return false;
  end if;
  perform set_config('bitkern.allow_referral', 'on', true);
  update public.profiles set referred_by = referrer where id = auth.uid();
  perform set_config('bitkern.allow_referral', '', true);
  return true;
end
$$;
grant execute on function public.apply_referral_code(text) to authenticated;

-- Downline walk: members see their own tree, nothing broader.
create or replace function public.referral_tree(_max_depth integer default 5)
returns table (member_id uuid, member_name text, code text, depth integer, joined_at timestamptz)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  return query
  with recursive downline as (
    select p.id, p.display_name, p.referral_code, p.created_at, 1 as walk_depth
      from public.profiles p
      where p.referred_by = auth.uid()
    union all
    select p.id, p.display_name, p.referral_code, p.created_at, x.walk_depth + 1
      from public.profiles p
      join downline x on p.referred_by = x.id
      where x.walk_depth < greatest(1, least(_max_depth, 10))
  )
  select d.id, d.display_name, d.referral_code, d.walk_depth, d.created_at
    from downline d
   order by d.walk_depth, d.created_at;
end
$$;
grant execute on function public.referral_tree(integer) to authenticated;

create or replace function public.referral_summary()
returns table (direct_count bigint, total_count bigint)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  direct bigint := 0;
  total bigint := 0;
begin
  select count(*) into direct from public.profiles where referred_by = auth.uid();
  with recursive downline as (
    select p.id from public.profiles p where p.referred_by = auth.uid()
    union all
    select p.id from public.profiles p join downline x on p.referred_by = x.id
  )
  select count(*) into total from downline;
  return query select direct, total;
end
$$;
grant execute on function public.referral_summary() to authenticated;

-- 8. Staking positions ----------------------------------------------------
create table public.positions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  plan_slug text not null,
  plan_name text not null,
  asset text not null,
  network text not null,
  amount numeric(24,8) not null check (amount > 0),
  mode text not null default 'simple' check (mode in ('simple', 'compound')),
  status text not null default 'pending' check (status in ('pending', 'active', 'locked', 'completed', 'cancelled')),
  lock_days integer not null default 0 check (lock_days >= 0),
  started_at timestamptz,
  matures_at timestamptz,
  created_at timestamptz not null default now()
);
GRANT SELECT ON public.positions TO authenticated;
GRANT ALL ON public.positions TO service_role;
ALTER TABLE public.positions ENABLE ROW LEVEL SECURITY;
create policy "members read own positions" on public.positions
  for select to authenticated using (user_id = auth.uid());
create policy "admins read all positions" on public.positions
  for select to authenticated using (public.has_role(auth.uid(), 'admin'));

-- 9. Deposit and withdrawal records --------------------------------------
create table public.deposits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  asset text not null,
  network text not null,
  amount numeric(24,8) not null check (amount > 0),
  reference text,
  status text not null default 'pending' check (status in ('pending', 'awaiting_confirmation', 'confirmed', 'rejected')),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references public.profiles(id) on delete set null
);
GRANT SELECT ON public.deposits TO authenticated;
GRANT ALL ON public.deposits TO service_role;
ALTER TABLE public.deposits ENABLE ROW LEVEL SECURITY;
create policy "members read own deposits" on public.deposits
  for select to authenticated using (user_id = auth.uid());
create policy "admins read all deposits" on public.deposits
  for select to authenticated using (public.has_role(auth.uid(), 'admin'));

create table public.withdrawals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  asset text not null,
  network text not null,
  amount numeric(24,8) not null check (amount > 0),
  address text not null,
  status text not null default 'requested' check (status in ('requested', 'approved', 'paid', 'rejected', 'cancelled')),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references public.profiles(id) on delete set null
);
GRANT SELECT ON public.withdrawals TO authenticated;
GRANT ALL ON public.withdrawals TO service_role;
ALTER TABLE public.withdrawals ENABLE ROW LEVEL SECURITY;
create policy "members read own withdrawals" on public.withdrawals
  for select to authenticated using (user_id = auth.uid());
create policy "admins read all withdrawals" on public.withdrawals
  for select to authenticated using (public.has_role(auth.uid(), 'admin'));

-- 10. Commissions and badges ---------------------------------------------
create table public.commissions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  from_user_id uuid references public.profiles(id) on delete set null,
  level smallint not null check (level between 1 and 10),
  amount numeric(24,8) not null check (amount >= 0),
  asset text not null default 'USDT',
  status text not null default 'pending' check (status in ('pending', 'eligible', 'paid', 'forfeited')),
  created_at timestamptz not null default now()
);
GRANT SELECT ON public.commissions TO authenticated;
GRANT ALL ON public.commissions TO service_role;
ALTER TABLE public.commissions ENABLE ROW LEVEL SECURITY;
create policy "members read own commissions" on public.commissions
  for select to authenticated using (user_id = auth.uid());
create policy "admins read all commissions" on public.commissions
  for select to authenticated using (public.has_role(auth.uid(), 'admin'));

create table public.user_badges (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  badge_key text not null,
  badge_name text not null,
  awarded_at timestamptz not null default now(),
  unique (user_id, badge_key)
);
GRANT SELECT ON public.user_badges TO authenticated;
GRANT ALL ON public.user_badges TO service_role;
ALTER TABLE public.user_badges ENABLE ROW LEVEL SECURITY;
create policy "members read own badges" on public.user_badges
  for select to authenticated using (user_id = auth.uid());
create policy "admins read all badges" on public.user_badges
  for select to authenticated using (public.has_role(auth.uid(), 'admin'));

-- 11. Identity checks -----------------------------------------------------
create table public.kyc_submissions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade unique,
  status text not null default 'not_started' check (status in ('not_started', 'submitted', 'under_review', 'approved', 'rejected')),
  document_ref text,
  submitted_at timestamptz,
  reviewed_at timestamptz,
  reviewed_by uuid references public.profiles(id) on delete set null
);
GRANT SELECT ON public.kyc_submissions TO authenticated;
GRANT ALL ON public.kyc_submissions TO service_role;
ALTER TABLE public.kyc_submissions ENABLE ROW LEVEL SECURITY;
create policy "members read own kyc" on public.kyc_submissions
  for select to authenticated using (user_id = auth.uid());
create policy "admins read all kyc" on public.kyc_submissions
  for select to authenticated using (public.has_role(auth.uid(), 'admin'));

-- 12. Airdrops ------------------------------------------------------------
create table public.airdrops (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  asset text not null default 'USDT',
  amount numeric(24,8) not null check (amount > 0),
  status text not null default 'draft' check (status in ('draft', 'live', 'closed')),
  starts_at timestamptz,
  ends_at timestamptz,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
GRANT SELECT ON public.airdrops TO authenticated;
GRANT ALL ON public.airdrops TO service_role;
ALTER TABLE public.airdrops ENABLE ROW LEVEL SECURITY;
create policy "members read live airdrops" on public.airdrops
  for select to authenticated using (status = 'live' or public.has_role(auth.uid(), 'admin'));

create table public.airdrop_claims (
  id uuid primary key default gen_random_uuid(),
  airdrop_id uuid not null references public.airdrops(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  claimed_at timestamptz not null default now(),
  unique (airdrop_id, user_id)
);
GRANT SELECT ON public.airdrop_claims TO authenticated;
GRANT ALL ON public.airdrop_claims TO service_role;
ALTER TABLE public.airdrop_claims ENABLE ROW LEVEL SECURITY;
create policy "members read own claims" on public.airdrop_claims
  for select to authenticated using (user_id = auth.uid());
create policy "admins read all claims" on public.airdrop_claims
  for select to authenticated using (public.has_role(auth.uid(), 'admin'));
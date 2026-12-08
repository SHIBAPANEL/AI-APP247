-- BITKERN AI teams: usernames at signup, leader approval before funding/staking,
-- and two-way team joining (member applies, or leader invites and member accepts).

-- 1. Usernames on profiles -------------------------------------------------
alter table public.profiles add column username text;

-- Existing members get a temporary username from their invitation code.
update public.profiles set username = lower('member_' || referral_code) where username is null;

create unique index profiles_username_key on public.profiles (lower(username));

-- 2. Signup trigger reads full name + username from the signup form --------
create or replace function public.new_member_profile()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  code text;
  raw_name text;
  raw_username text;
  clean_username text;
begin
  code := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
  raw_name := nullif(trim(coalesce(new.raw_user_meta_data ->> 'display_name', '')), '');
  raw_username := lower(trim(coalesce(new.raw_user_meta_data ->> 'username', '')));
  -- Usernames are 3-20 chars: letters, digits, underscore. Anything else falls back.
  if raw_username ~ '^[a-z0-9_]{3,20}$'
     and not exists (select 1 from public.profiles where lower(username) = raw_username) then
    clean_username := raw_username;
  else
    clean_username := lower('member_' || code);
  end if;

  insert into public.profiles (id, display_name, username, referral_code)
    values (new.id, coalesce(raw_name, nullif(split_part(coalesce(new.email, ''), '@', 1), '')), clean_username, code);
  insert into public.user_roles (user_id, role) values (new.id, 'nano');
  return new;
end
$$;

-- 3. Team requests ---------------------------------------------------------
-- direction 'apply': the member asked to join the leader's team.
-- direction 'invite': the leader asked the member to join; the member accepts.
create table public.team_requests (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.profiles(id) on delete cascade,
  leader_id uuid not null references public.profiles(id) on delete cascade,
  direction text not null check (direction in ('apply', 'invite')),
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined', 'cancelled')),
  created_at timestamptz not null default now(),
  responded_at timestamptz
);
GRANT SELECT ON public.team_requests TO authenticated;
GRANT ALL ON public.team_requests TO service_role;
ALTER TABLE public.team_requests ENABLE ROW LEVEL SECURITY;

-- Parties read their own requests; all writes go through the functions below.
create policy "parties read own team requests" on public.team_requests
  for select to authenticated
  using (member_id = auth.uid() or leader_id = auth.uid());
create policy "admins read all team requests" on public.team_requests
  for select to authenticated using (public.has_role(auth.uid(), 'admin'));

-- 4. Member asks to join a leader's team, by the leader's username ---------
create or replace function public.request_team(_leader_username text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  leader uuid;
begin
  if exists (select 1 from public.profiles where id = auth.uid() and referred_by is not null) then
    return 'already_in_team';
  end if;
  select id into leader from public.profiles
    where lower(username) = lower(trim(coalesce(_leader_username, ''))) limit 1;
  if leader is null then
    return 'leader_not_found';
  end if;
  if leader = auth.uid() then
    return 'cannot_join_self';
  end if;
  if exists (select 1 from public.team_requests where member_id = auth.uid() and status = 'pending') then
    return 'request_pending';
  end if;
  insert into public.team_requests (member_id, leader_id, direction) values (auth.uid(), leader, 'apply');
  return 'requested';
end
$$;
grant execute on function public.request_team(text) to authenticated;

-- 5. Leader invites a member by username -----------------------------------
create or replace function public.invite_team_member(_member_username text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  member uuid;
begin
  select id into member from public.profiles
    where lower(username) = lower(trim(coalesce(_member_username, ''))) limit 1;
  if member is null then
    return 'member_not_found';
  end if;
  if member = auth.uid() then
    return 'cannot_invite_self';
  end if;
  if exists (select 1 from public.profiles where id = member and referred_by is not null) then
    return 'member_in_team';
  end if;
  if exists (select 1 from public.team_requests where member_id = member and status = 'pending') then
    return 'request_pending';
  end if;
  insert into public.team_requests (member_id, leader_id, direction) values (member, auth.uid(), 'invite');
  return 'invited';
end
$$;
grant execute on function public.invite_team_member(text) to authenticated;

-- 6. The other party answers. Accepting links the member under the leader. -
create or replace function public.respond_team_request(_id uuid, _accept boolean)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  req public.team_requests%rowtype;
begin
  select * into req from public.team_requests where id = _id and status = 'pending';
  if req.id is null then
    return 'not_found';
  end if;
  -- 'apply' is answered by the leader; 'invite' is answered by the member.
  if (req.direction = 'apply' and req.leader_id <> auth.uid())
     or (req.direction = 'invite' and req.member_id <> auth.uid()) then
    return 'not_allowed';
  end if;

  if not _accept then
    update public.team_requests set status = 'declined', responded_at = now() where id = req.id;
    return 'declined';
  end if;

  if exists (select 1 from public.profiles where id = req.member_id and referred_by is not null) then
    update public.team_requests set status = 'cancelled', responded_at = now() where id = req.id;
    return 'already_in_team';
  end if;

  perform set_config('bitkern.allow_referral', 'on', true);
  update public.profiles set referred_by = req.leader_id where id = req.member_id;
  perform set_config('bitkern.allow_referral', '', true);

  update public.team_requests set status = 'accepted', responded_at = now() where id = req.id;
  -- One team only: every other pending request for this member is cancelled.
  update public.team_requests set status = 'cancelled', responded_at = now()
    where member_id = req.member_id and status = 'pending' and id <> req.id;
  return 'accepted';
end
$$;
grant execute on function public.respond_team_request(uuid, boolean) to authenticated;

-- 7. Requests the caller can see, with the other party's name --------------
create or replace function public.my_team_requests()
returns table (
  id uuid,
  direction text,
  status text,
  other_name text,
  other_username text,
  awaits_me boolean,
  created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  return query
  select t.id, t.direction, t.status,
         coalesce(o.display_name, o.username, 'Member') as other_name,
         coalesce(o.username, '') as other_username,
         ((t.direction = 'apply' and t.leader_id = auth.uid())
          or (t.direction = 'invite' and t.member_id = auth.uid())) as awaits_me,
         t.created_at
    from public.team_requests t
    join public.profiles o
      on o.id = case when t.member_id = auth.uid() then t.leader_id else t.member_id end
   where t.member_id = auth.uid() or t.leader_id = auth.uid()
   order by t.created_at desc;
end
$$;
grant execute on function public.my_team_requests() to authenticated;

-- 8. The caller's current leader, if any -----------------------------------
create or replace function public.my_leader()
returns table (leader_name text, leader_username text)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  return query
  select coalesce(l.display_name, l.username, 'Member'), coalesce(l.username, '')
    from public.profiles me
    join public.profiles l on l.id = me.referred_by
   where me.id = auth.uid();
end
$$;
grant execute on function public.my_leader() to authenticated;
alter table public.profiles add column leaderboard_visible boolean not null default false;
create table public.alpha_nominations(id uuid primary key default gen_random_uuid(),nominee_id uuid not null references public.profiles(id),nominated_by uuid not null references public.profiles(id),reason text not null,status text not null default 'pending' check(status in ('pending','approved','declined')),created_at timestamptz not null default now(),reviewed_at timestamptz,reviewed_by uuid,review_note text);
grant select on public.alpha_nominations to authenticated;
grant all on public.alpha_nominations to service_role;
alter table public.alpha_nominations enable row level security;
create policy "nomination parties and admins read" on public.alpha_nominations for select to authenticated using(nominee_id=auth.uid() or nominated_by=auth.uid() or public.has_role(auth.uid(),'admin'));
create unique index one_pending_alpha_nomination on public.alpha_nominations(nominee_id) where status='pending';
create table public.app_configuration(key text primary key,value jsonb not null,updated_at timestamptz not null default now(),updated_by uuid);
grant select on public.app_configuration to anon,authenticated;
grant all on public.app_configuration to service_role;
alter table public.app_configuration enable row level security;
create policy "safe public configuration" on public.app_configuration for select to anon,authenticated using(key='catalog');
create table public.admin_audit(id uuid primary key default gen_random_uuid(),actor_id uuid not null,action text not null,target text,created_at timestamptz not null default now());
grant select on public.admin_audit to authenticated;
grant all on public.admin_audit to service_role;
alter table public.admin_audit enable row level security;
create policy "admins read audit" on public.admin_audit for select to authenticated using(public.has_role(auth.uid(),'admin'));
create or replace function public.request_team(_leader_username text) returns text language plpgsql security definer set search_path=public as $$
declare leader uuid;
begin
 if auth.uid() is null then return 'not_allowed'; end if;
 if exists(select 1 from public.profiles where id=auth.uid() and referred_by is not null) then return 'already_in_team'; end if;
 select id into leader from public.profiles where lower(username)=lower(trim(_leader_username)) and public.has_role(id,'alpha');
 if leader is null then return 'leader_not_found'; end if;
 if leader=auth.uid() then return 'cannot_join_self'; end if;
 if exists(select 1 from public.team_requests where member_id=auth.uid() and status='pending') then return 'request_pending'; end if;
 insert into public.team_requests(member_id,leader_id,direction) values(auth.uid(),leader,'apply'); return 'requested';
end $$;
create or replace function public.invite_team_member(_member_username text) returns text language plpgsql security definer set search_path=public as $$
declare member uuid;
begin
 if auth.uid() is null or not public.has_role(auth.uid(),'alpha') then return 'alpha_required'; end if;
 select id into member from public.profiles where lower(username)=lower(trim(_member_username));
 if member is null then return 'member_not_found'; end if;
 if member=auth.uid() then return 'cannot_invite_self'; end if;
 if exists(select 1 from public.profiles where id=member and referred_by is not null) then return 'member_in_team'; end if;
 if exists(select 1 from public.team_requests where member_id=member and status='pending') then return 'request_pending'; end if;
 insert into public.team_requests(member_id,leader_id,direction) values(member,auth.uid(),'invite'); return 'invited';
end $$;
create or replace function public.respond_team_request(_id uuid,_accept boolean) returns text language plpgsql security definer set search_path=public as $$
declare req public.team_requests%rowtype;
begin
 if auth.uid() is null then return 'not_allowed'; end if;
 select * into req from public.team_requests where id=_id and status='pending' for update;
 if req.id is null then return 'not_found'; end if;
 if (req.direction='apply' and req.leader_id<>auth.uid()) or (req.direction='invite' and req.member_id<>auth.uid()) then return 'not_allowed'; end if;
 if not _accept then update public.team_requests set status='declined',responded_at=now() where id=_id; return 'declined'; end if;
 if not public.has_role(req.leader_id,'alpha') then return 'alpha_required'; end if;
 perform 1 from public.profiles where id=req.member_id for update;
 if exists(select 1 from public.profiles where id=req.member_id and referred_by is not null) then return 'already_in_team'; end if;
 perform set_config('bitkern.allow_referral','on',true);
 update public.profiles set referred_by=req.leader_id where id=req.member_id;
 perform set_config('bitkern.allow_referral','',true);
 update public.team_requests set status='accepted',responded_at=now() where id=_id;
 update public.team_requests set status='cancelled',responded_at=now() where member_id=req.member_id and status='pending' and id<>_id;
 return 'accepted';
end $$;
create or replace function public.apply_referral_code(_code text) returns boolean language plpgsql security definer set search_path=public as $$
declare leader_name text; result text;
begin
 select username into leader_name from public.profiles where referral_code=upper(trim(_code)) and public.has_role(id,'alpha');
 if leader_name is null then return false; end if;
 result:=public.request_team(leader_name); return result='requested';
end $$;
create or replace function public.referral_tree(_max_depth integer default 5) returns table(member_id uuid,member_name text,code text,depth integer,joined_at timestamptz) language plpgsql stable security definer set search_path=public as $$
begin
 if not public.has_role(auth.uid(),'alpha') then return; end if;
 return query with recursive downline as (
 select p.id,p.display_name,p.referral_code,p.created_at,1 as walk_depth from public.profiles p where p.referred_by=auth.uid()
 union all select p.id,p.display_name,p.referral_code,p.created_at,x.walk_depth+1 from public.profiles p join downline x on p.referred_by=x.id where x.walk_depth<greatest(1,least(_max_depth,10)))
 select d.id,d.display_name,d.referral_code,d.walk_depth,d.created_at from downline d order by d.walk_depth,d.created_at;
end $$;
create or replace function public.referral_summary() returns table(direct_count bigint,total_count bigint) language plpgsql stable security definer set search_path=public as $$
begin
 if not public.has_role(auth.uid(),'alpha') then return query select 0::bigint,0::bigint; return; end if;
 return query select (select count(*) from public.profiles where referred_by=auth.uid()),(select count(*) from public.referral_tree(10));
end $$;
create or replace function public.nominate_alpha(_username text,_reason text) returns text language plpgsql security definer set search_path=public as $$
declare nominee uuid;
begin
 if auth.uid() is null or not public.has_role(auth.uid(),'alpha') then return 'alpha_required'; end if;
 select id into nominee from public.profiles where lower(username)=lower(trim(_username));
 if nominee is null or not public.has_role(nominee,'nano') or public.has_role(nominee,'alpha') or public.has_role(nominee,'admin') then return 'nano_required'; end if;
 if length(trim(_reason))<10 then return 'reason_required'; end if;
 insert into public.alpha_nominations(nominee_id,nominated_by,reason) values(nominee,auth.uid(),left(trim(_reason),1000)) on conflict do nothing;
 if not found then return 'already_pending'; end if; return 'nominated';
end $$;
revoke all on function public.nominate_alpha(text,text) from public,anon;
grant execute on function public.nominate_alpha(text,text) to authenticated;
create or replace function public.review_alpha_nomination(_id uuid,_approve boolean,_note text) returns text language plpgsql security definer set search_path=public as $$
declare n public.alpha_nominations%rowtype;
begin
 if auth.uid() is null or not public.has_role(auth.uid(),'admin') then raise exception 'Forbidden'; end if;
 select * into n from public.alpha_nominations where id=_id and status='pending' for update;
 if n.id is null then return 'not_pending'; end if;
 if _approve then
 if public.has_role(n.nominee_id,'admin') then return 'ineligible'; end if;
 delete from public.user_roles where user_id=n.nominee_id and role='nano';
 insert into public.user_roles(user_id,role) values(n.nominee_id,'alpha') on conflict do nothing;
 end if;
 update public.alpha_nominations set status=case when _approve then 'approved' else 'declined' end,reviewed_at=now(),reviewed_by=auth.uid(),review_note=left(_note,1000) where id=_id;
 insert into public.admin_audit(actor_id,action,target) values(auth.uid(),case when _approve then 'approve_alpha' else 'decline_alpha' end,_id::text); return 'reviewed';
end $$;
revoke all on function public.review_alpha_nomination(uuid,boolean,text) from public,anon;
grant execute on function public.review_alpha_nomination(uuid,boolean,text) to authenticated;
create or replace function public.recognition_board() returns table(member_id uuid,username text,member_name text,tier text,badge_count bigint) language sql stable security definer set search_path=public as $$
 select p.id,p.username,coalesce(p.display_name,p.username),case when public.has_role(p.id,'alpha') then 'alpha' else 'nano' end,count(b.id)
 from public.profiles p join public.user_badges b on b.user_id=p.id where auth.uid() is not null and p.leaderboard_visible and not public.has_role(p.id,'admin')
 group by p.id order by count(b.id) desc,p.username asc limit 100;
$$;
revoke all on function public.recognition_board() from public,anon;
grant execute on function public.recognition_board() to authenticated;
create or replace function public.my_active_direct_stakers() returns bigint language sql stable security definer set search_path=public as $$
 select count(*) from public.profiles p where p.referred_by=auth.uid() and public.has_role(auth.uid(),'alpha') and exists(select 1 from public.positions s where s.user_id=p.id and s.status in ('active','locked'));
$$;
revoke all on function public.my_active_direct_stakers() from public,anon;
grant execute on function public.my_active_direct_stakers() to authenticated;
create or replace function public.admin_set_role(_user_id uuid,_role public.app_role) returns boolean language plpgsql security definer set search_path=public as $$
begin
 if auth.uid() is null or not public.has_role(auth.uid(),'admin') then raise exception 'Forbidden'; end if;
 if _user_id=auth.uid() and _role<>'admin' then return false; end if;
 if not exists(select 1 from public.profiles where id=_user_id) then return false; end if;
 delete from public.user_roles where user_id=_user_id;
 insert into public.user_roles(user_id,role) values(_user_id,_role);
 insert into public.admin_audit(actor_id,action,target) values(auth.uid(),'set_role',_user_id::text); return true;
end $$;
revoke all on function public.admin_set_role(uuid,public.app_role) from public,anon;
grant execute on function public.admin_set_role(uuid,public.app_role) to authenticated;
create or replace function public.my_team_requests() returns table(id uuid,direction text,status text,other_name text,other_username text,awaits_me boolean,created_at timestamptz) language sql stable security definer set search_path=public as $$
 select t.id,t.direction,t.status,coalesce(o.display_name,o.username,'Member'),coalesce(o.username,''),((t.direction='apply' and t.leader_id=auth.uid()) or (t.direction='invite' and t.member_id=auth.uid())),t.created_at
 from public.team_requests t join public.profiles o on o.id=case when t.member_id=auth.uid() then t.leader_id else t.member_id end
 where (t.member_id=auth.uid() or (t.leader_id=auth.uid() and public.has_role(auth.uid(),'alpha'))) and public.has_role(t.leader_id,'alpha') order by t.created_at desc;
$$;
create or replace function public.my_leader() returns table(leader_name text,leader_username text) language sql stable security definer set search_path=public as $$
 select coalesce(l.display_name,l.username,'Member'),coalesce(l.username,'') from public.profiles me join public.profiles l on l.id=me.referred_by where me.id=auth.uid() and public.has_role(l.id,'alpha');
$$;
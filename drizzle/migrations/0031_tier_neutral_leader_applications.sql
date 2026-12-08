-- Universal leader applications: Nano and Alpha applicants may join any active Nano or Alpha leader.
-- Preserve one-leader, active-account, self-join, cycle and leader-approval safeguards.
CREATE OR REPLACE FUNCTION public.request_team(_leader_username text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE leader uuid;
BEGIN
 PERFORM pg_advisory_xact_lock(726281);
 IF auth.uid() IS NULL OR NOT public.is_team_member(auth.uid()) THEN RETURN 'member_required'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=auth.uid() AND status='active') THEN RETURN 'not_allowed'; END IF;
 IF EXISTS(SELECT 1 FROM public.profiles WHERE id=auth.uid() AND referred_by IS NOT NULL) THEN RETURN 'already_in_team'; END IF;
 SELECT p.id INTO leader FROM public.profiles p
 WHERE lower(p.username)=lower(trim(coalesce(_leader_username,'')))
   AND p.status='active' AND public.is_team_member(p.id)
   AND NOT public.has_role(p.id,'admin') LIMIT 1;
 IF leader IS NULL THEN RETURN 'leader_not_found'; END IF;
 IF leader=auth.uid() THEN RETURN 'cannot_join_self'; END IF;
 IF EXISTS(SELECT 1 FROM public.team_descendants(auth.uid()) WHERE member_id=leader) THEN RETURN 'cycle'; END IF;
 IF EXISTS(SELECT 1 FROM public.team_requests WHERE member_id=auth.uid() AND status='pending') THEN RETURN 'request_pending'; END IF;
 INSERT INTO public.team_requests(member_id,leader_id,direction) VALUES(auth.uid(),leader,'apply');
 RETURN 'requested';
END $$;
REVOKE ALL ON FUNCTION public.request_team(text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.request_team(text) TO authenticated;

-- Remove the same tier restriction from direct referral username linking.
CREATE OR REPLACE FUNCTION public.apply_referral_username(_username text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE referrer uuid; previous_flag text;
BEGIN
 PERFORM pg_advisory_xact_lock(726281);
 IF auth.uid() IS NULL OR NOT public.is_team_member(auth.uid()) THEN RETURN false; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=auth.uid() AND status='active' AND referred_by IS NULL) THEN RETURN false; END IF;
 SELECT id INTO referrer FROM public.profiles
 WHERE lower(username)=lower(trim(coalesce(_username,''))) AND status='active' AND public.is_team_member(id);
 IF referrer IS NULL OR referrer=auth.uid() OR public.has_role(referrer,'admin')
    OR EXISTS(SELECT 1 FROM public.team_descendants(auth.uid()) WHERE member_id=referrer) THEN RETURN false; END IF;
 previous_flag:=coalesce(current_setting('bitkern.allow_referral',true),'');
 PERFORM set_config('bitkern.allow_referral','on',true);
 UPDATE public.profiles SET referred_by=referrer WHERE id=auth.uid() AND referred_by IS NULL;
 PERFORM set_config('bitkern.allow_referral',previous_flag,true);
 UPDATE public.team_requests SET status='cancelled',responded_at=now() WHERE member_id=auth.uid() AND status='pending';
 RETURN true;
END $$;
REVOKE ALL ON FUNCTION public.apply_referral_username(text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.apply_referral_username(text) TO authenticated;

-- Keep referral signup consistent with the same tier-neutral policy.
CREATE OR REPLACE FUNCTION public.new_member_profile()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE code text; raw_name text; raw_username text; clean_username text;
 raw_referral_username text; referrer uuid; previous_flag text;
BEGIN
 PERFORM pg_advisory_xact_lock(726281);
 code:=upper(substr(replace(gen_random_uuid()::text,'-',''),1,8));
 raw_name:=nullif(trim(coalesce(new.raw_user_meta_data->>'display_name','')),'');
 raw_username:=lower(trim(coalesce(new.raw_user_meta_data->>'username','')));
 raw_referral_username:=lower(trim(coalesce(new.raw_user_meta_data->>'referral_username','')));
 IF raw_username ~ '^[a-z0-9_]{3,20}$' AND NOT EXISTS(SELECT 1 FROM public.profiles WHERE lower(username)=raw_username) THEN
  clean_username:=raw_username;
 ELSE clean_username:=lower('member_'||code); END IF;
 INSERT INTO public.profiles(id,display_name,username,referral_code,email,phone,country)
 VALUES(new.id,coalesce(raw_name,nullif(split_part(coalesce(new.email,''),'@',1),'')),clean_username,code,new.email,
   coalesce(nullif(btrim(new.phone),''),nullif(btrim(new.raw_user_meta_data->>'phone'),''),nullif(btrim(new.raw_user_meta_data->>'phone_number'),'')),
   nullif(btrim(new.raw_user_meta_data->>'country'),''));
 INSERT INTO public.user_roles(user_id,role) VALUES(new.id,'nano');
 SELECT id INTO referrer FROM public.profiles
 WHERE lower(username)=raw_referral_username AND status='active' AND public.is_team_member(id)
   AND NOT public.has_role(id,'admin');
 IF referrer IS NOT NULL AND referrer<>new.id THEN
  previous_flag:=coalesce(current_setting('bitkern.allow_referral',true),'');
  PERFORM set_config('bitkern.allow_referral','on',true);
  UPDATE public.profiles SET referred_by=referrer WHERE id=new.id;
  PERFORM set_config('bitkern.allow_referral',previous_flag,true);
  INSERT INTO public.admin_audit(actor_id,action,target)
  VALUES(new.id,'referral_signup',jsonb_build_object('member',new.id,'referrer',referrer)::text);
 END IF;
 RETURN new;
END $$;

-- Permit an Alpha relationship to point to either member tier while preserving all other edge checks.
CREATE OR REPLACE FUNCTION public.guard_team_edge() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NEW.referred_by IS DISTINCT FROM OLD.referred_by THEN
  IF NEW.referred_by IS NOT NULL THEN
   IF NOT public.is_team_member(NEW.id) OR NOT EXISTS (
     SELECT 1 FROM public.profiles p WHERE p.id=NEW.referred_by AND p.status='active'
       AND public.is_team_member(p.id) AND NOT public.has_role(p.id,'admin')
   ) OR NEW.id=NEW.referred_by THEN RAISE EXCEPTION 'Referral must point to another active member'; END IF;
   IF EXISTS(SELECT 1 FROM public.team_descendants(NEW.id) WHERE member_id=NEW.referred_by) THEN RAISE EXCEPTION 'Referral would create a cycle'; END IF;
  END IF;
  NEW.team_joined_at:=CASE WHEN NEW.referred_by IS NULL THEN NULL ELSE now() END;
  IF auth.uid() IS NOT NULL THEN
   INSERT INTO public.admin_audit(actor_id,action,target)
   VALUES(auth.uid(),'team_change',jsonb_build_object('member',NEW.id,'previous_leader',OLD.referred_by,'new_leader',NEW.referred_by)::text);
  END IF;
 END IF;
 RETURN NEW;
END $$;

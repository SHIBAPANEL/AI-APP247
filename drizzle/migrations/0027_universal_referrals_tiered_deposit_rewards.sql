-- Universal referrals: every active Nano or Alpha can refer members.
-- Nano direct rewards are 5%; Alpha direct rewards are 10%, on every confirmed deposit.
CREATE OR REPLACE FUNCTION public.guard_team_edge() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NEW.referred_by IS DISTINCT FROM OLD.referred_by THEN
  IF NEW.referred_by IS NOT NULL THEN
   IF NOT public.is_team_member(NEW.id) OR NOT EXISTS (
     SELECT 1 FROM public.profiles p WHERE p.id=NEW.referred_by AND p.status='active'
       AND public.is_team_member(p.id)
   ) OR NEW.id=NEW.referred_by THEN RAISE EXCEPTION 'Referral must point to another active member'; END IF;
   IF EXISTS(SELECT 1 FROM public.team_descendants(NEW.id) WHERE member_id=NEW.referred_by) THEN RAISE EXCEPTION 'Referral would create a cycle'; END IF;
   IF public.has_role(NEW.id,'alpha') AND NOT public.is_active_alpha(NEW.referred_by) THEN
     RAISE EXCEPTION 'An Alpha must be referred by an active Alpha';
   END IF;
  END IF;
  NEW.team_joined_at:=CASE WHEN NEW.referred_by IS NULL THEN NULL ELSE now() END;
  IF auth.uid() IS NOT NULL THEN
   INSERT INTO public.admin_audit(actor_id,action,target)
   VALUES(auth.uid(),'team_change',jsonb_build_object('member',NEW.id,'previous_leader',OLD.referred_by,'new_leader',NEW.referred_by)::text);
  END IF;
 END IF;
 RETURN NEW;
END $$;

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
 WHERE lower(username)=raw_referral_username AND status='active' AND public.is_team_member(id);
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

CREATE OR REPLACE FUNCTION public.apply_referral_username(_username text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE referrer uuid; previous_flag text;
BEGIN
 PERFORM pg_advisory_xact_lock(726281);
 IF auth.uid() IS NULL OR NOT public.is_team_member(auth.uid()) THEN RETURN false; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=auth.uid() AND status='active' AND referred_by IS NULL) THEN RETURN false; END IF;
 SELECT id INTO referrer FROM public.profiles
 WHERE lower(username)=lower(trim(coalesce(_username,''))) AND status='active' AND public.is_team_member(id);
 IF referrer IS NULL OR referrer=auth.uid() OR EXISTS(SELECT 1 FROM public.team_descendants(auth.uid()) WHERE member_id=referrer) THEN RETURN false; END IF;
 IF public.has_role(auth.uid(),'alpha') AND NOT public.is_active_alpha(referrer) THEN RETURN false; END IF;
 previous_flag:=coalesce(current_setting('bitkern.allow_referral',true),'');
 PERFORM set_config('bitkern.allow_referral','on',true);
 UPDATE public.profiles SET referred_by=referrer WHERE id=auth.uid() AND referred_by IS NULL;
 PERFORM set_config('bitkern.allow_referral',previous_flag,true);
 UPDATE public.team_requests SET status='cancelled',responded_at=now() WHERE member_id=auth.uid() AND status='pending';
 RETURN true;
END $$;
REVOKE ALL ON FUNCTION public.apply_referral_username(text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.apply_referral_username(text) TO authenticated;

CREATE OR REPLACE FUNCTION public.capture_deposit_commission()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE referrer uuid; pct numeric; captured uuid; referrer_is_alpha boolean;
BEGIN
 PERFORM pg_advisory_xact_lock(726281);
 IF TG_OP='UPDATE' AND EXISTS(SELECT 1 FROM public.deposit_commission_snapshots WHERE deposit_id=NEW.id) THEN
  IF NEW.amount IS DISTINCT FROM OLD.amount OR NEW.asset IS DISTINCT FROM OLD.asset OR NEW.user_id IS DISTINCT FROM OLD.user_id THEN
   RAISE EXCEPTION 'Confirmed deposit details are immutable';
  END IF;
  IF NEW.status NOT IN ('confirmed','completed','approved') THEN
   UPDATE public.deposit_commission_snapshots SET reversed_at=coalesce(reversed_at,now()) WHERE deposit_id=NEW.id;
   UPDATE public.commissions SET status='reversed' WHERE deposit_id=NEW.id;
  END IF;
  RETURN NEW;
 END IF;
 IF NEW.status NOT IN ('confirmed','completed','approved') OR NEW.amount IS NULL OR NEW.amount<=0
    OR NEW.amount::text IN ('NaN','Infinity','-Infinity') THEN RETURN NEW; END IF;
 SELECT p.referred_by INTO referrer FROM public.profiles p
 WHERE p.id=NEW.user_id AND p.status='active' AND public.is_team_member(p.id);
 IF referrer IS NOT NULL AND NOT EXISTS(
   SELECT 1 FROM public.profiles r WHERE r.id=referrer AND r.status='active' AND public.is_team_member(r.id)
 ) THEN referrer:=NULL; END IF;
 referrer_is_alpha:=coalesce(public.is_active_alpha(referrer),false);
 pct:=CASE WHEN referrer IS NULL THEN 0 WHEN referrer_is_alpha THEN 10 ELSE 5 END;
 INSERT INTO public.deposit_commission_snapshots(deposit_id,alpha_id,rate,deposit_amount,asset)
 VALUES(NEW.id,referrer,pct,NEW.amount,NEW.asset)
 ON CONFLICT DO NOTHING RETURNING deposit_id INTO captured;
 IF captured IS NOT NULL AND referrer IS NOT NULL AND pct>0 THEN
  INSERT INTO public.commissions(user_id,from_user_id,level,amount,asset,status,deposit_id,rate_snapshot,category)
  VALUES(referrer,NEW.user_id,1,round(NEW.amount*pct/100,8),NEW.asset,'eligible',NEW.id,pct,'direct_deposit')
  ON CONFLICT DO NOTHING;
 END IF;
 RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION public.admin_set_role(_user_id uuid,_role public.app_role)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE referrer uuid;
BEGIN
 IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Forbidden'; END IF;
 IF _user_id=auth.uid() AND _role<>'admin' THEN RETURN false; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=_user_id) THEN RETURN false; END IF;
 IF _role='alpha' THEN
  SELECT referred_by INTO referrer FROM public.profiles WHERE id=_user_id;
  IF NOT public.is_active_alpha(referrer) THEN RETURN false; END IF;
 END IF;
 DELETE FROM public.user_roles WHERE user_id=_user_id;
 INSERT INTO public.user_roles(user_id,role) VALUES(_user_id,_role);
 INSERT INTO public.admin_audit(actor_id,action,target) VALUES(auth.uid(),'set_role',_user_id::text);
 RETURN true;
END $$;
REVOKE ALL ON FUNCTION public.admin_set_role(uuid,public.app_role) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.admin_set_role(uuid,public.app_role) TO authenticated;

CREATE OR REPLACE FUNCTION public.my_leader()
RETURNS TABLE(leader_name text,leader_username text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT coalesce(r.display_name,r.username,'Member'),coalesce(r.username,'')
 FROM public.profiles me JOIN public.profiles r ON r.id=me.referred_by
 WHERE me.id=auth.uid() AND public.is_team_member(r.id);
$$;
REVOKE ALL ON FUNCTION public.my_leader() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.my_leader() TO authenticated;

-- Nano members can inspect their own direct referrals; Alpha members can inspect the full network.
CREATE OR REPLACE FUNCTION public.referral_tree(_max_depth integer DEFAULT 5)
RETURNS TABLE(member_id uuid,member_name text,code text,depth integer,joined_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT p.id,coalesce(p.display_name,p.username),coalesce(p.username,''),d.depth,coalesce(p.team_joined_at,p.created_at)
 FROM public.team_descendants(auth.uid()) d
 JOIN public.profiles p ON p.id=d.member_id
 WHERE public.is_team_member(p.id)
   AND ((public.has_role(auth.uid(),'alpha') AND d.depth<=greatest(1,least(coalesce(_max_depth,5),100)))
     OR (public.has_role(auth.uid(),'nano') AND d.depth=1))
 ORDER BY d.depth,p.created_at;
$$;
REVOKE ALL ON FUNCTION public.referral_tree(integer) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.referral_tree(integer) TO authenticated;

CREATE OR REPLACE FUNCTION public.referral_summary()
RETURNS TABLE(direct_count bigint,total_count bigint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT count(*) FILTER(WHERE d.depth=1),
        CASE WHEN public.has_role(auth.uid(),'alpha') THEN count(*) ELSE count(*) FILTER(WHERE d.depth=1) END
 FROM public.team_descendants(auth.uid()) d
 WHERE public.is_team_member(d.member_id)
   AND (public.has_role(auth.uid(),'alpha') OR (public.has_role(auth.uid(),'nano') AND d.depth=1));
$$;
REVOKE ALL ON FUNCTION public.referral_summary() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.referral_summary() TO authenticated;


-- Preserve an Alpha's own sponsor edge when a Nano is promoted to Alpha.
-- Admin accounts remain outside the referral network.
CREATE OR REPLACE FUNCTION public.guard_team_role()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE sponsor uuid;
BEGIN
 PERFORM pg_advisory_xact_lock(726281);
 IF TG_OP IN ('DELETE','UPDATE') THEN
  IF OLD.role='alpha' AND (TG_OP='DELETE' OR NEW.role<>'alpha' OR NEW.user_id<>OLD.user_id)
     AND EXISTS(SELECT 1 FROM public.profiles WHERE referred_by=OLD.user_id) THEN
   RAISE EXCEPTION 'Reassign this Alpha downline before changing their role';
  END IF;
 END IF;
 IF TG_OP IN ('INSERT','UPDATE') THEN
  IF NEW.role='alpha' THEN
   SELECT referred_by INTO sponsor FROM public.profiles WHERE id=NEW.user_id;
   IF NOT public.is_active_alpha(sponsor) THEN
    RAISE EXCEPTION 'An Alpha must be sponsored by an active Alpha';
   END IF;
   UPDATE public.team_requests SET status='cancelled',responded_at=now()
    WHERE member_id=NEW.user_id AND status='pending';
  ELSIF NEW.role='admin' THEN
   PERFORM set_config('bitkern.allow_referral','on',true);
   UPDATE public.profiles SET referred_by=NULL WHERE id=NEW.user_id AND referred_by IS NOT NULL;
   PERFORM set_config('bitkern.allow_referral','',true);
   UPDATE public.team_requests SET status='cancelled',responded_at=now()
    WHERE member_id=NEW.user_id AND status='pending';
  END IF;
 END IF;
 IF TG_OP='DELETE' THEN RETURN OLD; END IF;
 RETURN NEW;
END $$;

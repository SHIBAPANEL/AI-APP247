-- Switch new referral attribution to Alpha usernames. Existing lineage and legacy codes remain intact.
CREATE OR REPLACE FUNCTION public.apply_referral_username(_username text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE leader uuid; previous_flag text;
BEGIN
  PERFORM pg_advisory_xact_lock(726281);
  IF auth.uid() IS NULL OR NOT public.is_team_member(auth.uid()) THEN RETURN false; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id=auth.uid() AND status='active' AND referred_by IS NULL) THEN RETURN false; END IF;
  SELECT id INTO leader FROM public.profiles WHERE lower(username)=lower(trim(coalesce(_username,''))) AND public.is_active_alpha(id);
  IF leader IS NULL OR leader=auth.uid() OR EXISTS(SELECT 1 FROM public.team_descendants(auth.uid()) WHERE member_id=leader) THEN RETURN false; END IF;
  previous_flag:=coalesce(current_setting('bitkern.allow_referral',true),'');
  PERFORM set_config('bitkern.allow_referral','on',true);
  UPDATE public.profiles SET referred_by=leader WHERE id=auth.uid() AND referred_by IS NULL;
  PERFORM set_config('bitkern.allow_referral',previous_flag,true);
  UPDATE public.team_requests SET status='cancelled',responded_at=now() WHERE member_id=auth.uid() AND status='pending';
  RETURN true;
END $$;
REVOKE ALL ON FUNCTION public.apply_referral_username(text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.apply_referral_username(text) TO authenticated;

-- Signup resolves a username to the Alpha's internal profile UUID. Old code metadata remains a fallback.
CREATE OR REPLACE FUNCTION public.new_member_profile()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE code text; raw_name text; raw_username text; clean_username text; raw_referral_username text; leader uuid; previous_flag text;
BEGIN
  PERFORM pg_advisory_xact_lock(726281);
  code:=upper(substr(replace(gen_random_uuid()::text,'-',''),1,8));
  raw_name:=nullif(trim(coalesce(new.raw_user_meta_data->>'display_name','')),'');
  raw_username:=lower(trim(coalesce(new.raw_user_meta_data->>'username','')));
  raw_referral_username:=lower(trim(coalesce(new.raw_user_meta_data->>'referral_username','')));
  IF raw_username ~ '^[a-z0-9_]{3,20}$' AND NOT EXISTS(SELECT 1 FROM public.profiles WHERE lower(username)=raw_username) THEN
    clean_username:=raw_username;
  ELSE
    clean_username:=lower('member_'||code);
  END IF;
  INSERT INTO public.profiles(id,display_name,username,referral_code,email,phone,country)
    VALUES(new.id,coalesce(raw_name,nullif(split_part(coalesce(new.email,''),'@',1),'')),clean_username,code,new.email,
      coalesce(nullif(btrim(new.phone),''),nullif(btrim(new.raw_user_meta_data->>'phone'),''),nullif(btrim(new.raw_user_meta_data->>'phone_number'),'')),
      nullif(btrim(new.raw_user_meta_data->>'country'),''));
  INSERT INTO public.user_roles(user_id,role) VALUES(new.id,'nano');
  SELECT id INTO leader FROM public.profiles WHERE lower(username)=raw_referral_username AND public.is_active_alpha(id);
  IF leader IS NULL THEN
    SELECT id INTO leader FROM public.profiles
      WHERE referral_code=upper(trim(coalesce(nullif(new.raw_user_meta_data->>'referral_code',''),raw_referral_username)))
        AND public.is_active_alpha(id);
  END IF;
  IF leader IS NOT NULL AND leader<>new.id THEN
    previous_flag:=coalesce(current_setting('bitkern.allow_referral',true),'');
    PERFORM set_config('bitkern.allow_referral','on',true);
    UPDATE public.profiles SET referred_by=leader WHERE id=new.id;
    PERFORM set_config('bitkern.allow_referral',previous_flag,true);
    INSERT INTO public.admin_audit(actor_id,action,target)
      VALUES(new.id,'referral_signup',jsonb_build_object('member',new.id,'leader',leader)::text);
  END IF;
  RETURN new;
END $$;

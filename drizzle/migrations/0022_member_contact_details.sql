-- Persist member contact details on profiles so the member and admin console share one source of truth.
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS email text, ADD COLUMN IF NOT EXISTS phone text, ADD COLUMN IF NOT EXISTS country text;

-- Backfill existing accounts from Supabase Auth and signup metadata.
UPDATE public.profiles AS p SET email=u.email, phone=COALESCE(NULLIF(btrim(u.phone),''),NULLIF(btrim(u.raw_user_meta_data->>'phone'),''),NULLIF(btrim(u.raw_user_meta_data->>'phone_number'),'')), country=NULLIF(btrim(u.raw_user_meta_data->>'country'),'') FROM auth.users AS u WHERE u.id=p.id;

-- Do not allow ordinary profile updates to spoof Auth-owned contact details.
CREATE OR REPLACE FUNCTION public.protect_profile_contact_details() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF current_user NOT IN ('postgres','service_role') AND COALESCE(current_setting('bitkern.sync_contact_details',true),'')<>'on' THEN
  NEW.email:=OLD.email; NEW.phone:=OLD.phone; NEW.country:=OLD.country;
 END IF;
 RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS profiles_protect_contact_details ON public.profiles;
CREATE TRIGGER profiles_protect_contact_details BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.protect_profile_contact_details();

-- Preserve the current username/referral signup behavior and persist contact fields.
CREATE OR REPLACE FUNCTION public.new_member_profile() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE code text; raw_name text; raw_username text; clean_username text; leader uuid; previous_flag text;
BEGIN
 PERFORM pg_advisory_xact_lock(726281);
 code:=upper(substr(replace(gen_random_uuid()::text,'-',''),1,8));
 raw_name:=nullif(trim(coalesce(new.raw_user_meta_data->>'display_name','')),'');
 raw_username:=lower(trim(coalesce(new.raw_user_meta_data->>'username','')));
 IF raw_username ~ '^[a-z0-9_]{3,20}$' AND NOT EXISTS(SELECT 1 FROM public.profiles WHERE lower(username)=raw_username) THEN clean_username:=raw_username; ELSE clean_username:=lower('member_'||code); END IF;
 INSERT INTO public.profiles(id,display_name,username,referral_code,email,phone,country) VALUES(new.id,coalesce(raw_name,nullif(split_part(coalesce(new.email,''),'@',1),'')),clean_username,code,new.email,coalesce(nullif(btrim(new.phone),''),nullif(btrim(new.raw_user_meta_data->>'phone'),''),nullif(btrim(new.raw_user_meta_data->>'phone_number'),'')),nullif(btrim(new.raw_user_meta_data->>'country'),''));
 INSERT INTO public.user_roles(user_id,role) VALUES(new.id,'nano');
 SELECT id INTO leader FROM public.profiles WHERE referral_code=upper(trim(coalesce(new.raw_user_meta_data->>'referral_code',''))) AND public.is_active_alpha(id);
 IF leader IS NOT NULL AND leader<>new.id THEN
  previous_flag:=coalesce(current_setting('bitkern.allow_referral',true),''); PERFORM set_config('bitkern.allow_referral','on',true);
  UPDATE public.profiles SET referred_by=leader WHERE id=new.id; PERFORM set_config('bitkern.allow_referral',previous_flag,true);
  INSERT INTO public.admin_audit(actor_id,action,target) VALUES(new.id,'referral_signup',jsonb_build_object('member',new.id,'leader',leader)::text);
 END IF;
 RETURN new;
END $$;

-- Sync later email/phone/country changes made through Supabase Auth.
CREATE OR REPLACE FUNCTION public.sync_member_contact_details() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE previous_flag text;
BEGIN
 previous_flag:=coalesce(current_setting('bitkern.sync_contact_details',true),''); PERFORM set_config('bitkern.sync_contact_details','on',true);
 UPDATE public.profiles SET email=new.email, phone=coalesce(nullif(btrim(new.phone),''),nullif(btrim(new.raw_user_meta_data->>'phone'),''),nullif(btrim(new.raw_user_meta_data->>'phone_number'),'')), country=nullif(btrim(new.raw_user_meta_data->>'country'),'') WHERE id=new.id;
 PERFORM set_config('bitkern.sync_contact_details',previous_flag,true); RETURN new;
END $$;
DROP TRIGGER IF EXISTS on_auth_user_contact_details_updated ON auth.users;
CREATE TRIGGER on_auth_user_contact_details_updated AFTER UPDATE OF email,phone,raw_user_meta_data ON auth.users FOR EACH ROW EXECUTE FUNCTION public.sync_member_contact_details();

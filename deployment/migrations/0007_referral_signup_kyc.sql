-- Requires migrations 0000–0006. Safe to rerun; no account or financial seeding.
CREATE OR REPLACE FUNCTION public.apply_referral_code(_code text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE leader uuid; previous_flag text;
BEGIN
 PERFORM pg_advisory_xact_lock(726281);
 IF auth.uid() IS NULL OR NOT public.is_team_member(auth.uid()) THEN RETURN false; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=auth.uid() AND status='active' AND referred_by IS NULL) THEN RETURN false; END IF;
 SELECT id INTO leader FROM public.profiles WHERE referral_code=upper(trim(_code)) AND public.is_active_alpha(id);
 IF leader IS NULL OR leader=auth.uid() OR EXISTS(SELECT 1 FROM public.team_descendants(auth.uid()) WHERE member_id=leader) THEN RETURN false; END IF;
 previous_flag:=coalesce(current_setting('bitkern.allow_referral',true),'');
 PERFORM set_config('bitkern.allow_referral','on',true);
 UPDATE public.profiles SET referred_by=leader WHERE id=auth.uid() AND referred_by IS NULL;
 PERFORM set_config('bitkern.allow_referral',previous_flag,true);
 UPDATE public.team_requests SET status='cancelled',responded_at=now() WHERE member_id=auth.uid() AND status='pending';
 RETURN true;
END $$;
REVOKE ALL ON FUNCTION public.apply_referral_code(text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.apply_referral_code(text) TO authenticated;

CREATE OR REPLACE FUNCTION public.new_member_profile()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE code text; raw_name text; raw_username text; clean_username text; leader uuid; previous_flag text;
BEGIN
 PERFORM pg_advisory_xact_lock(726281);
 code:=upper(substr(replace(gen_random_uuid()::text,'-',''),1,8));
 raw_name:=nullif(trim(coalesce(new.raw_user_meta_data->>'display_name','')),'');
 raw_username:=lower(trim(coalesce(new.raw_user_meta_data->>'username','')));
 IF raw_username ~ '^[a-z0-9_]{3,20}$' AND NOT EXISTS(SELECT 1 FROM public.profiles WHERE lower(username)=raw_username) THEN clean_username:=raw_username;
 ELSE clean_username:=lower('member_'||code); END IF;
 INSERT INTO public.profiles(id,display_name,username,referral_code) VALUES(new.id,coalesce(raw_name,nullif(split_part(coalesce(new.email,''),'@',1),'')),clean_username,code);
 INSERT INTO public.user_roles(user_id,role) VALUES(new.id,'nano');
 SELECT id INTO leader FROM public.profiles WHERE referral_code=upper(trim(coalesce(new.raw_user_meta_data->>'referral_code',''))) AND public.is_active_alpha(id);
 IF leader IS NOT NULL AND leader<>new.id THEN
  previous_flag:=coalesce(current_setting('bitkern.allow_referral',true),'');
  PERFORM set_config('bitkern.allow_referral','on',true);
  UPDATE public.profiles SET referred_by=leader WHERE id=new.id;
  PERFORM set_config('bitkern.allow_referral',previous_flag,true);
  INSERT INTO public.admin_audit(actor_id,action,target) VALUES(new.id,'referral_signup',jsonb_build_object('member',new.id,'leader',leader)::text);
 END IF;
 RETURN new;
END $$;

-- Private documents: users create only their own immutable objects. No public URLs.
DROP POLICY IF EXISTS "members upload own kyc" ON storage.objects;
CREATE POLICY "members upload own kyc" ON storage.objects FOR INSERT TO authenticated WITH CHECK (
 bucket_id='kyc-documents' AND (storage.foldername(name))[1]=auth.uid()::text
 AND EXISTS(SELECT 1 FROM public.profiles WHERE id=auth.uid() AND status='active')
);
DROP POLICY IF EXISTS "members and admins read kyc" ON storage.objects;
CREATE POLICY "members and admins read kyc" ON storage.objects FOR SELECT TO authenticated USING (
 bucket_id='kyc-documents' AND ((storage.foldername(name))[1]=auth.uid()::text OR public.has_role(auth.uid(),'admin'))
);

CREATE OR REPLACE FUNCTION public.submit_kyc(_document_ref text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE current_status text;
BEGIN
 IF auth.uid() IS NULL OR NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=auth.uid() AND status='active') THEN RETURN 'not_allowed'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(auth.uid()::text,0));
 SELECT status INTO current_status FROM public.kyc_submissions WHERE user_id=auth.uid() FOR UPDATE;
 IF current_status IN ('approved','submitted','under_review') THEN RETURN 'already_submitted'; END IF;
 IF length(_document_ref)>200 OR split_part(_document_ref,'/',1)<>auth.uid()::text OR NOT EXISTS(SELECT 1 FROM storage.objects WHERE bucket_id='kyc-documents' AND name=_document_ref) THEN RETURN 'invalid_document'; END IF;
 INSERT INTO public.kyc_submissions(user_id,status,document_ref,submitted_at) VALUES(auth.uid(),'submitted',_document_ref,now())
 ON CONFLICT(user_id) DO UPDATE SET status='submitted',document_ref=excluded.document_ref,submitted_at=now(),reviewed_at=NULL,reviewed_by=NULL;
 RETURN 'submitted';
END $$;
REVOKE ALL ON FUNCTION public.submit_kyc(text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.submit_kyc(text) TO authenticated;

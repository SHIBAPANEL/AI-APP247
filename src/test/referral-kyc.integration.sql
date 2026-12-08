-- Run on a development database as a privileged operator. Uses three existing
-- development profiles; all changes are rolled back. Never run on production.
BEGIN;
DO $$
DECLARE ids uuid[]; admin_id uuid; alpha_id uuid; nano_id uuid; code text;
BEGIN
 SELECT array_agg(id) INTO ids FROM (SELECT id FROM public.profiles ORDER BY created_at LIMIT 3) p;
 IF coalesce(array_length(ids,1),0)<3 THEN RAISE EXCEPTION 'Three development profiles required'; END IF;
 admin_id:=ids[1]; alpha_id:=ids[2]; nano_id:=ids[3];
 PERFORM set_config('bitkern.allow_referral','on',true);
 UPDATE public.profiles SET referred_by=NULL WHERE id=ANY(ids) OR referred_by=ANY(ids);
 PERFORM set_config('bitkern.allow_referral','',true);
 DELETE FROM public.user_roles WHERE user_id=ANY(ids);
 INSERT INTO public.user_roles(user_id,role) VALUES(admin_id,'admin'),(alpha_id,'alpha'),(nano_id,'nano');
 UPDATE public.profiles SET status='active' WHERE id=ANY(ids);
 SELECT referral_code INTO code FROM public.profiles WHERE id=alpha_id;
 PERFORM set_config('request.jwt.claim.sub',nano_id::text,true);
 IF public.apply_referral_code('INVALID') THEN RAISE EXCEPTION 'Invalid code allowed'; END IF;
 IF NOT public.apply_referral_code(lower(code)) THEN RAISE EXCEPTION 'Alpha referral placement failed'; END IF;
 IF (SELECT referred_by FROM public.profiles WHERE id=nano_id) IS DISTINCT FROM alpha_id THEN RAISE EXCEPTION 'Referral did not create a downline'; END IF;
 IF EXISTS(SELECT 1 FROM public.team_requests WHERE member_id=nano_id AND status='pending') THEN RAISE EXCEPTION 'Referral still needs approval'; END IF;
 IF public.apply_referral_code(code) THEN RAISE EXCEPTION 'Existing team overwritten'; END IF;
 IF public.submit_kyc(admin_id::text||'/00000000-0000-0000-0000-000000000000.pdf')<>'invalid_document' THEN RAISE EXCEPTION 'Other users document accepted'; END IF;
 BEGIN
  PERFORM public.admin_review_identity(nano_id,'approved','Checked document',now());
  RAISE EXCEPTION 'Non-admin identity reviewer allowed';
 EXCEPTION WHEN raise_exception THEN
  IF SQLERRM<>'Forbidden' THEN RAISE; END IF;
 END;
 PERFORM set_config('request.jwt.claim.sub',admin_id::text,true);
 IF public.admin_review_identity(nano_id,'approved','',now())<>'reason_required' THEN RAISE EXCEPTION 'Reasonless identity approval allowed'; END IF;
 RAISE NOTICE 'Referral and KYC integration checks passed';
END $$;
ROLLBACK;
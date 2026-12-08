ALTER TABLE public.kyc_submissions ADD COLUMN IF NOT EXISTS review_reason text;
CREATE OR REPLACE FUNCTION public.admin_review_identity(_user_id uuid,_status text,_reason text,_submitted_at timestamptz)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE k public.kyc_submissions%ROWTYPE;
BEGIN
 IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Forbidden'; END IF;
 IF _status IS NULL OR _status NOT IN ('approved','rejected','under_review') THEN RETURN 'invalid_status'; END IF;
 IF _reason IS NULL OR length(trim(_reason))<3 OR length(trim(_reason))>1000 THEN RETURN 'reason_required'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(_user_id::text,0));
 SELECT * INTO k FROM public.kyc_submissions WHERE user_id=_user_id FOR UPDATE;
 IF k.id IS NULL THEN RETURN 'not_found'; END IF;
 IF _submitted_at IS NULL OR k.submitted_at IS DISTINCT FROM _submitted_at THEN RETURN 'submission_changed'; END IF;
 IF k.status NOT IN ('submitted','under_review') THEN RETURN 'already_reviewed'; END IF;
 IF k.document_ref IS NULL OR split_part(k.document_ref,'/',1)<>_user_id::text OR NOT EXISTS(SELECT 1 FROM storage.objects WHERE bucket_id='kyc-documents' AND name=k.document_ref) THEN RETURN 'document_missing'; END IF;
 UPDATE public.kyc_submissions SET status=_status,review_reason=trim(_reason),reviewed_at=now(),reviewed_by=auth.uid() WHERE id=k.id;
 INSERT INTO public.admin_audit(actor_id,action,target) VALUES(auth.uid(),'identity_'||_status,jsonb_build_object('member',_user_id,'submission',k.id,'reason',trim(_reason))::text);
 RETURN 'reviewed';
END $$;
REVOKE ALL ON FUNCTION public.admin_review_identity(uuid,text,text,timestamptz) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.admin_review_identity(uuid,text,text,timestamptz) TO authenticated;
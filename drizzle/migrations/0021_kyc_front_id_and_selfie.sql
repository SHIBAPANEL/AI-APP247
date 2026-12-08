-- Move KYC from front/back ID images to front ID + holding-ID photo.
-- This is additive: the legacy back_document_ref column and stored objects are retained.

ALTER TABLE public.kyc_submissions
  ADD COLUMN IF NOT EXISTS front_document_ref text,
  ADD COLUMN IF NOT EXISTS selfie_document_ref text;

-- Drop the old two-argument overload so the parameter names and contract are exact.
DROP FUNCTION IF EXISTS public.submit_kyc(text,text);

CREATE FUNCTION public.submit_kyc(_front_document_ref text, _selfie_document_ref text)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  current_status text;
BEGIN
  IF auth.uid() IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND status = 'active'
  ) THEN
    RETURN 'not_allowed';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended(auth.uid()::text, 0));

  SELECT status INTO current_status
  FROM public.kyc_submissions
  WHERE user_id = auth.uid()
  FOR UPDATE;

  IF current_status IN ('approved', 'submitted', 'under_review') THEN
    RETURN 'already_submitted';
  END IF;

  IF _front_document_ref IS NULL
    OR _selfie_document_ref IS NULL
    OR length(_front_document_ref) > 200
    OR length(_selfie_document_ref) > 200
    OR split_part(_front_document_ref, '/', 1) <> auth.uid()::text
    OR split_part(_selfie_document_ref, '/', 1) <> auth.uid()::text
    OR _front_document_ref = _selfie_document_ref
    OR NOT EXISTS (
      SELECT 1 FROM storage.objects
      WHERE bucket_id = 'kyc-documents'
        AND name = _front_document_ref
    )
    OR NOT EXISTS (
      SELECT 1 FROM storage.objects
      WHERE bucket_id = 'kyc-documents'
        AND name = _selfie_document_ref
        AND COALESCE(metadata->>'mimetype', '') IN ('image/jpeg', 'image/png')
    )
  THEN
    RETURN 'invalid_document';
  END IF;

  INSERT INTO public.kyc_submissions (
    user_id, status, document_ref, front_document_ref,
    selfie_document_ref, submitted_at
  )
  VALUES (
    auth.uid(), 'submitted', _front_document_ref, _front_document_ref,
    _selfie_document_ref, now()
  )
  ON CONFLICT (user_id) DO UPDATE SET
    status = 'submitted',
    document_ref = EXCLUDED.document_ref,
    front_document_ref = EXCLUDED.front_document_ref,
    selfie_document_ref = EXCLUDED.selfie_document_ref,
    submitted_at = now(),
    reviewed_at = NULL,
    reviewed_by = NULL,
    review_reason = NULL;

  RETURN 'submitted';
END;
$$;

REVOKE ALL ON FUNCTION public.submit_kyc(text,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_kyc(text,text) TO authenticated;
DROP FUNCTION IF EXISTS public.submit_kyc(text);

-- Review and approval require both private images to exist and belong to the member.
CREATE OR REPLACE FUNCTION public.admin_review_identity(
  _user_id uuid,
  _status text,
  _reason text,
  _submitted_at timestamptz
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  k public.kyc_submissions%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Forbidden';
  END IF;

  IF _status IS NULL OR _status NOT IN ('approved', 'rejected', 'under_review') THEN
    RETURN 'invalid_status';
  END IF;

  IF _reason IS NULL OR length(trim(_reason)) < 3 OR length(trim(_reason)) > 1000 THEN
    RETURN 'reason_required';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended(_user_id::text, 0));

  SELECT * INTO k
  FROM public.kyc_submissions
  WHERE user_id = _user_id
  FOR UPDATE;

  IF k.id IS NULL THEN
    RETURN 'not_found';
  END IF;

  IF _submitted_at IS NULL OR k.submitted_at IS DISTINCT FROM _submitted_at THEN
    RETURN 'submission_changed';
  END IF;

  IF k.status NOT IN ('submitted', 'under_review') THEN
    RETURN 'already_reviewed';
  END IF;

  IF k.front_document_ref IS NULL
    OR k.selfie_document_ref IS NULL
    OR split_part(k.front_document_ref, '/', 1) <> _user_id::text
    OR split_part(k.selfie_document_ref, '/', 1) <> _user_id::text
    OR NOT EXISTS (
      SELECT 1 FROM storage.objects
      WHERE bucket_id = 'kyc-documents'
        AND name = k.front_document_ref
    )
    OR NOT EXISTS (
      SELECT 1 FROM storage.objects
      WHERE bucket_id = 'kyc-documents'
        AND name = k.selfie_document_ref
        AND COALESCE(metadata->>'mimetype', '') IN ('image/jpeg', 'image/png')
    )
  THEN
    RETURN 'document_missing';
  END IF;

  UPDATE public.kyc_submissions
  SET status = _status,
      review_reason = trim(_reason),
      reviewed_at = now(),
      reviewed_by = auth.uid()
  WHERE id = k.id;

  INSERT INTO public.admin_audit(actor_id, action, target)
  VALUES (
    auth.uid(),
    'identity_' || _status,
    jsonb_build_object('member', _user_id, 'submission', k.id, 'reason', trim(_reason))::text
  );

  RETURN 'reviewed';
END;
$$;

REVOKE ALL ON FUNCTION public.admin_review_identity(uuid,text,text,timestamptz) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_review_identity(uuid,text,text,timestamptz) TO authenticated;

-- Old pending front/back submissions do not satisfy the new selfie requirement.
-- Mark them rejected so members can resubmit; keep their existing references and files.
UPDATE public.kyc_submissions
SET status = 'rejected',
    review_reason = 'Please resubmit your front ID image and a photo of you holding the same ID.',
    reviewed_at = now(),
    reviewed_by = NULL
WHERE status IN ('submitted', 'under_review')
  AND selfie_document_ref IS NULL;

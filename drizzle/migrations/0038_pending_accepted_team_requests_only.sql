-- Team application records are retained only while pending or after acceptance.
-- Cancelling, declining, or superseding an application removes the row entirely.

-- Clean up historical terminal records that are not part of the retained lifecycle.
DELETE FROM public.team_requests
WHERE status NOT IN ('pending', 'accepted');

-- Keep the one-upline rule on applicants and allow leaders to accept any number
-- of distinct members. There is intentionally no leader-side downline limit.
CREATE OR REPLACE FUNCTION public.respond_team_request(_id uuid, _accept boolean)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  req public.team_requests%rowtype;
  actor public.profiles%rowtype;
BEGIN
  PERFORM pg_advisory_xact_lock(726281);
  IF auth.uid() IS NULL THEN
    RETURN 'not_allowed';
  END IF;

  SELECT * INTO req
  FROM public.team_requests
  WHERE id = _id AND status = 'pending'
  FOR UPDATE;

  IF req.id IS NULL THEN
    RETURN 'not_found';
  END IF;

  IF (req.direction = 'apply' AND req.leader_id <> auth.uid())
     OR (req.direction = 'invite' AND req.member_id <> auth.uid()) THEN
    RETURN 'not_allowed';
  END IF;

  IF NOT _accept THEN
    -- Preserve the existing application-declined email notification, then remove the request.
    IF req.direction = 'apply' THEN
      SELECT * INTO actor FROM public.profiles WHERE id = req.leader_id;
      PERFORM public.enqueue_email_notification(
        req.member_id,
        'team_application_declined',
        jsonb_build_object(
          'request_id', req.id,
          'other_name', coalesce(actor.display_name, actor.username, 'Member'),
          'other_username', coalesce(actor.username, '')
        ),
        'team_application_declined:' || req.id::text
      );
    END IF;

    DELETE FROM public.team_requests WHERE id = req.id;
    RETURN 'declined';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = req.leader_id
      AND status = 'active'
      AND public.is_team_member(id)
      AND NOT public.has_role(id, 'admin')
  ) THEN
    RETURN 'leader_not_found';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = req.member_id
      AND status = 'active'
      AND public.is_team_member(id)
  ) THEN
    RETURN 'member_required';
  END IF;

  -- An applicant can have only one upline. A leader can have unlimited downlines.
  IF EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = req.member_id AND referred_by IS NOT NULL
  ) THEN
    DELETE FROM public.team_requests WHERE id = req.id;
    RETURN 'already_in_team';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.team_descendants(req.member_id)
    WHERE member_id = req.leader_id
  ) THEN
    RETURN 'cycle';
  END IF;

  PERFORM set_config('bitkern.allow_referral', 'on', true);
  UPDATE public.profiles
  SET referred_by = req.leader_id
  WHERE id = req.member_id AND referred_by IS NULL;

  IF NOT FOUND THEN
    PERFORM set_config('bitkern.allow_referral', '', true);
    RETURN 'already_in_team';
  END IF;

  PERFORM set_config('bitkern.allow_referral', '', true);

  -- Retain the accepted application only; remove any other pending applications
  -- this member may have from legacy or concurrent data.
  DELETE FROM public.team_requests
  WHERE member_id = req.member_id
    AND status = 'pending'
    AND id <> req.id;

  UPDATE public.team_requests
  SET status = 'accepted', responded_at = now()
  WHERE id = req.id;

  RETURN 'accepted';
END;
$$;

REVOKE ALL ON FUNCTION public.respond_team_request(uuid, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.respond_team_request(uuid, boolean) TO authenticated;

-- Requester can delete only their own pending application. No cancelled row is retained.
CREATE OR REPLACE FUNCTION public.cancel_team_application(_id uuid)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  deleted_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN 'not_found';
  END IF;

  DELETE FROM public.team_requests
  WHERE id = _id
    AND member_id = auth.uid()
    AND direction = 'apply'
    AND status = 'pending'
  RETURNING id INTO deleted_id;

  IF deleted_id IS NULL THEN
    RETURN 'not_found';
  END IF;

  RETURN 'cancelled';
END;
$$;

REVOKE ALL ON FUNCTION public.cancel_team_application(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cancel_team_application(uuid) TO authenticated;

-- Direct referral linking must also remove any now-obsolete pending applications.
CREATE OR REPLACE FUNCTION public.apply_referral_username(_username text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  referrer uuid;
  previous_flag text;
BEGIN
  PERFORM pg_advisory_xact_lock(726281);
  IF auth.uid() IS NULL OR NOT public.is_team_member(auth.uid()) THEN
    RETURN false;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND status = 'active' AND referred_by IS NULL
  ) THEN
    RETURN false;
  END IF;

  SELECT id INTO referrer
  FROM public.profiles
  WHERE lower(username) = lower(trim(coalesce(_username, '')))
    AND status = 'active'
    AND public.is_team_member(id);

  IF referrer IS NULL
     OR referrer = auth.uid()
     OR public.has_role(referrer, 'admin')
     OR EXISTS (
       SELECT 1 FROM public.team_descendants(auth.uid())
       WHERE member_id = referrer
     ) THEN
    RETURN false;
  END IF;

  previous_flag := coalesce(current_setting('bitkern.allow_referral', true), '');
  PERFORM set_config('bitkern.allow_referral', 'on', true);
  UPDATE public.profiles
  SET referred_by = referrer
  WHERE id = auth.uid() AND referred_by IS NULL;
  PERFORM set_config('bitkern.allow_referral', previous_flag, true);

  DELETE FROM public.team_requests
  WHERE member_id = auth.uid() AND status = 'pending';

  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.apply_referral_username(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.apply_referral_username(text) TO authenticated;

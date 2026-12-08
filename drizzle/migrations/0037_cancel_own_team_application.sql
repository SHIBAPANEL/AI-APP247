-- Allow an applicant to cancel only their own pending request to join a leader.
CREATE OR REPLACE FUNCTION public.cancel_team_application(_id uuid)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  cancelled_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN 'not_found';
  END IF;

  UPDATE public.team_requests
  SET status = 'cancelled',
      responded_at = now()
  WHERE id = _id
    AND member_id = auth.uid()
    AND direction = 'apply'
    AND status = 'pending'
  RETURNING id INTO cancelled_id;

  IF cancelled_id IS NULL THEN
    RETURN 'not_found';
  END IF;

  RETURN 'cancelled';
END;
$$;

REVOKE ALL ON FUNCTION public.cancel_team_application(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cancel_team_application(uuid) TO authenticated;

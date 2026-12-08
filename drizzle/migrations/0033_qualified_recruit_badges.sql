-- Enforce the whitepaper's recruit badge qualification at the database boundary.
-- A direct active staker must be an active team member with an active or locked position.

CREATE OR REPLACE FUNCTION public.admin_award_recruit_badge(
  _user uuid,
  _badge_name text
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  required_count integer;
  actual_count bigint;
  badge_key text;
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Forbidden';
  END IF;

  required_count := CASE trim(coalesce(_badge_name, ''))
    WHEN 'Rising Star Recruit' THEN 20
    WHEN 'Silver Star Recruit' THEN 50
    WHEN 'Gold Star Recruit' THEN 100
    WHEN 'Platinum Star Recruit' THEN 500
    WHEN 'Diamond Star Recruit' THEN 1000
    ELSE NULL
  END;
  IF required_count IS NULL THEN RETURN 'invalid_badge'; END IF;

  IF _user IS NULL OR NOT public.is_team_member(_user)
     OR NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = _user AND status = 'active') THEN
    RETURN 'member_required';
  END IF;

  SELECT count(*) INTO actual_count
  FROM public.profiles p
  WHERE p.referred_by = _user
    AND p.status = 'active'
    AND public.is_team_member(p.id)
    AND EXISTS (
      SELECT 1 FROM public.positions s
      WHERE s.user_id = p.id AND s.status IN ('active', 'locked')
    );

  IF actual_count < required_count THEN RETURN 'not_eligible'; END IF;

  badge_key := lower(regexp_replace(trim(_badge_name), '[^a-zA-Z0-9]+', '-', 'g'));
  INSERT INTO public.user_badges(user_id, badge_key, badge_name)
  VALUES (_user, badge_key, trim(_badge_name))
  ON CONFLICT (user_id, badge_key) DO NOTHING;

  IF NOT FOUND THEN RETURN 'already_awarded'; END IF;

  INSERT INTO public.admin_audit(actor_id, action, target)
  VALUES (
    auth.uid(),
    'recruit_badge_awarded',
    jsonb_build_object(
      'user_id', _user,
      'badge_name', trim(_badge_name),
      'direct_active_stakers', actual_count,
      'required_count', required_count
    )::text
  );

  RETURN 'awarded';
END;
$$;

REVOKE ALL ON FUNCTION public.admin_award_recruit_badge(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_award_recruit_badge(uuid, text) TO authenticated;

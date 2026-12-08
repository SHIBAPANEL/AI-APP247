-- Return the complete Alpha downline tree to the leadership workspace.
-- The previous implementation returned only direct Nano referrals, which hid
-- Alpha sub-leaders and every generation below them from the tree UI.
-- Admin visibility remains global; Alpha visibility is restricted to descendants.

CREATE OR REPLACE FUNCTION public.leadership_workspace()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  result jsonb;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Forbidden';
  END IF;

  IF NOT public.has_role(auth.uid(), 'alpha')
     AND NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Forbidden';
  END IF;

  IF public.has_role(auth.uid(), 'admin') THEN
    SELECT coalesce(
      jsonb_agg(
        jsonb_build_object(
          'id', p.id,
          'name', coalesce(p.display_name, p.username),
          'username', p.username,
          'role', CASE WHEN public.has_role(p.id, 'alpha') THEN 'alpha' ELSE 'nano' END,
          'leaderId', p.referred_by,
          'joinedAt', coalesce(p.team_joined_at, p.created_at),
          'status', p.status,
          'rate', r.rate,
          'activeStaker', EXISTS (
            SELECT 1 FROM public.positions s
            WHERE s.user_id = p.id AND s.status IN ('active', 'locked')
          )
        )
        ORDER BY p.created_at, p.id
      ),
      '[]'::jsonb
    )
    INTO result
    FROM public.profiles p
    LEFT JOIN public.alpha_commission_rates r ON r.alpha_id = p.id
    WHERE NOT public.has_role(p.id, 'admin')
      AND (public.has_role(p.id, 'alpha') OR public.is_nano_member(p.id));

    RETURN result;
  END IF;

  WITH RECURSIVE network AS (
    SELECT
      p.id,
      p.referred_by,
      1 AS depth,
      ARRAY[auth.uid(), p.id]::uuid[] AS visited
    FROM public.profiles p
    WHERE p.referred_by = auth.uid()
      AND p.id <> auth.uid()
      AND NOT public.has_role(p.id, 'admin')
      AND (public.has_role(p.id, 'alpha') OR public.is_nano_member(p.id))

    UNION ALL

    SELECT
      child.id,
      child.referred_by,
      parent.depth + 1,
      parent.visited || child.id
    FROM public.profiles child
    JOIN network parent ON child.referred_by = parent.id
    WHERE child.id <> ALL(parent.visited)
      AND NOT public.has_role(child.id, 'admin')
      AND (public.has_role(child.id, 'alpha') OR public.is_nano_member(child.id))
  )
  SELECT coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', p.id,
        'name', coalesce(p.display_name, p.username),
        'username', p.username,
        'role', CASE WHEN public.has_role(p.id, 'alpha') THEN 'alpha' ELSE 'nano' END,
        'leaderId', p.referred_by,
        'joinedAt', coalesce(p.team_joined_at, p.created_at),
        'status', p.status,
        'rate', r.rate,
        'activeStaker', EXISTS (
          SELECT 1 FROM public.positions s
          WHERE s.user_id = p.id AND s.status IN ('active', 'locked')
        )
      )
      ORDER BY network.depth, p.created_at, p.id
    ),
    '[]'::jsonb
  )
  INTO result
  FROM network
  JOIN public.profiles p ON p.id = network.id
  LEFT JOIN public.alpha_commission_rates r ON r.alpha_id = p.id;

  RETURN result;
END;
$$;

REVOKE ALL ON FUNCTION public.leadership_workspace() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.leadership_workspace() TO authenticated;

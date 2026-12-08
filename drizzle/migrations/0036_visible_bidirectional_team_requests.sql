-- Make pending applications visible to both parties, even if the other profile
-- cannot be joined for display metadata. The request itself remains authoritative.
CREATE OR REPLACE FUNCTION public.my_team_requests()
RETURNS TABLE (
  id uuid,
  direction text,
  status text,
  other_name text,
  other_username text,
  awaits_me boolean,
  created_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    t.id,
    t.direction,
    t.status,
    coalesce(o.display_name, o.username, 'Member') AS other_name,
    coalesce(o.username, '') AS other_username,
    (
      (t.direction = 'apply' AND t.leader_id = auth.uid())
      OR
      (t.direction = 'invite' AND t.member_id = auth.uid())
    ) AS awaits_me,
    t.created_at
  FROM public.team_requests AS t
  LEFT JOIN public.profiles AS o
    ON o.id = CASE
      WHEN t.member_id = auth.uid() THEN t.leader_id
      ELSE t.member_id
    END
  WHERE auth.uid() IS NOT NULL
    AND (t.member_id = auth.uid() OR t.leader_id = auth.uid())
  ORDER BY t.created_at DESC;
$$;

REVOKE ALL ON FUNCTION public.my_team_requests() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.my_team_requests() TO authenticated;

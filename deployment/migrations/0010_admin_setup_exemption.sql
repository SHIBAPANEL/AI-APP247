-- Apply after 0008_manual_deposits and 0009_manual_deposit_safeguards.
-- Only stored admin roles bypass member onboarding, never account status or proof/review guards.
CREATE OR REPLACE FUNCTION public.deposit_member_eligible(_id uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT EXISTS(
  SELECT 1 FROM public.profiles p WHERE p.id=_id AND p.status='active'
  AND (
   public.has_role(p.id,'admin')
   OR (
    public.is_team_member(p.id) AND public.is_active_alpha(p.referred_by)
    AND EXISTS(SELECT 1 FROM public.kyc_submissions k WHERE k.user_id=p.id AND k.status='approved')
   )
  )
 );
$$;
REVOKE ALL ON FUNCTION public.deposit_member_eligible(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.deposit_member_eligible(uuid) TO authenticated;
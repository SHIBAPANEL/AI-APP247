-- Audited admin member support and privacy-safe account anonymisation.\n-- Keep the profile tombstone (and ledger references) after the Supabase identity is deleted.\nALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_id_fkey;
CREATE TABLE IF NOT EXISTS public.admin_support_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id uuid NOT NULL,
  member_id uuid NOT NULL,
  started_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  ended_at timestamptz,
  CHECK (expires_at > started_at)
);
CREATE INDEX IF NOT EXISTS admin_support_sessions_active_idx
  ON public.admin_support_sessions(admin_id, member_id, expires_at)
  WHERE ended_at IS NULL;
ALTER TABLE public.admin_support_sessions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.admin_support_sessions FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.admin_support_sessions TO service_role;

CREATE TABLE IF NOT EXISTS public.admin_support_actions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL,
  admin_id uuid NOT NULL,
  member_id uuid NOT NULL,
  action text NOT NULL,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS admin_support_actions_member_idx
  ON public.admin_support_actions(member_id, created_at DESC);
ALTER TABLE public.admin_support_actions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.admin_support_actions FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.admin_support_actions TO service_role;

CREATE OR REPLACE FUNCTION public.admin_anonymize_member(_user_id uuid)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  member_status text;
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Forbidden';
  END IF;
  IF _user_id IS NULL OR _user_id = auth.uid() THEN RETURN 'protected_admin'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(_user_id::text, 0));
  PERFORM 1 FROM public.profiles WHERE id = _user_id FOR UPDATE;
  IF NOT FOUND THEN RETURN 'not_found'; END IF;
  IF public.has_role(_user_id, 'admin') THEN RETURN 'protected_admin'; END IF;
  IF EXISTS (SELECT 1 FROM public.positions WHERE user_id = _user_id AND status IN ('active','locked')) THEN
    RETURN 'active_position';
  END IF;
  IF EXISTS (SELECT 1 FROM public.deposits WHERE user_id = _user_id AND status IN ('pending','awaiting_confirmation')) THEN
    RETURN 'pending_deposit';
  END IF;
  IF EXISTS (SELECT 1 FROM public.withdrawals WHERE user_id = _user_id AND status IN ('requested','approved')) THEN
    RETURN 'pending_withdrawal';
  END IF;

  DELETE FROM public.kyc_submissions WHERE user_id = _user_id;
  DELETE FROM public.team_requests WHERE member_id = _user_id OR leader_id = _user_id;
  DELETE FROM public.airdrop_claims WHERE user_id = _user_id;
  DELETE FROM public.user_badges WHERE user_id = _user_id;
  DELETE FROM public.alpha_nominations WHERE nominee_id = _user_id OR nominated_by = _user_id;
  UPDATE public.profiles
    SET display_name = 'Deleted member',
        username = 'deleted_' || substr(replace(_user_id::text, '-', ''), 1, 12),
        email = NULL,
        phone = NULL,
        country = NULL,
        wallet_address = NULL,
        preferred_network = NULL,
        status = 'deleted',
        updated_at = now()
    WHERE id = _user_id;
  UPDATE public.admin_support_sessions
    SET ended_at = now()
    WHERE member_id = _user_id AND ended_at IS NULL;
  INSERT INTO public.admin_audit(actor_id, action, target)
    VALUES (auth.uid(), 'member_account_anonymized', _user_id::text);
  RETURN 'anonymized';
END;
$$;
REVOKE ALL ON FUNCTION public.admin_anonymize_member(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_anonymize_member(uuid) TO authenticated;

-- Preserve tombstone profiles when their auth identity is removed, while
-- retaining the existing cascade cleanup for ordinary auth-user deletions.
CREATE OR REPLACE FUNCTION public.cleanup_deleted_auth_profile()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  DELETE FROM public.profiles WHERE id = OLD.id AND status <> 'deleted';
  RETURN OLD;
END;
$$;
DROP TRIGGER IF EXISTS on_auth_user_deleted_cleanup ON auth.users;
CREATE TRIGGER on_auth_user_deleted_cleanup
  AFTER DELETE ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.cleanup_deleted_auth_profile();

-- A deleted tombstone must never be reactivated through the normal status RPC.
CREATE OR REPLACE FUNCTION public.admin_set_status(_user_id uuid, _status text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Forbidden'; END IF;
  IF _status NOT IN ('active', 'suspended', 'banned') THEN RETURN false; END IF;
  IF _user_id = auth.uid() AND _status <> 'active' THEN RETURN false; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = _user_id AND status <> 'deleted') THEN RETURN false; END IF;
  UPDATE public.profiles SET status = _status, updated_at = now() WHERE id = _user_id;
  INSERT INTO public.admin_audit(actor_id, action, target)
    VALUES (auth.uid(), 'set_status:' || _status, _user_id::text);
  RETURN true;
END;
$$;
REVOKE ALL ON FUNCTION public.admin_set_status(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_set_status(uuid, text) TO authenticated;

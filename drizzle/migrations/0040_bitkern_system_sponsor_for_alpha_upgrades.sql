-- BITKERN system sponsor for sponsorless Alpha upgrades.
-- Only the designated admin can be used as a system sponsor, and only through
-- admin_set_role when an Alpha candidate has no existing sponsor.
-- Existing referral edges and historical commission records are not changed.

CREATE OR REPLACE FUNCTION public.bitkern_system_sponsor_id()
RETURNS uuid
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
AS $$
  SELECT '1b2edf2a-4fde-472e-b303-8875c9d3793d'::uuid;
$$;

REVOKE ALL ON FUNCTION public.bitkern_system_sponsor_id() FROM PUBLIC, anon, authenticated;

DO $verify_system_sponsor$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = public.bitkern_system_sponsor_id()
      AND p.status = 'active'
      AND public.has_role(p.id, 'admin')
  ) THEN
    RAISE EXCEPTION 'Configured BITKERN system sponsor must exist, be active, and have the admin role';
  END IF;
END;
$verify_system_sponsor$;

-- Permit the designated admin as a referral root only during the guarded
-- sponsor assignment performed by admin_set_role. Ordinary referral placement
-- continues to reject admin accounts.
CREATE OR REPLACE FUNCTION public.guard_team_edge()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  allow_system_sponsor boolean :=
    coalesce(current_setting('bitkern.allow_system_sponsor', true), '') = 'on';
BEGIN
  IF NEW.referred_by IS DISTINCT FROM OLD.referred_by THEN
    IF NEW.referred_by IS NOT NULL THEN
      IF NOT public.is_team_member(NEW.id) OR NOT EXISTS (
        SELECT 1
        FROM public.profiles p
        WHERE p.id = NEW.referred_by
          AND p.status = 'active'
          AND (
            (
              p.id = public.bitkern_system_sponsor_id()
              AND allow_system_sponsor
              AND public.has_role(p.id, 'admin')
            )
            OR (
              public.is_team_member(p.id)
              AND NOT public.has_role(p.id, 'admin')
            )
          )
      ) OR NEW.id = NEW.referred_by THEN
        RAISE EXCEPTION 'Referral must point to another active member or the designated system sponsor';
      END IF;

      IF EXISTS (
        SELECT 1
        FROM public.team_descendants(NEW.id)
        WHERE member_id = NEW.referred_by
      ) THEN
        RAISE EXCEPTION 'Referral would create a cycle';
      END IF;

      INSERT INTO public.referral_reward_snapshots(member_id, referrer_id, rate, captured_at)
      VALUES (
        NEW.id,
        NEW.referred_by,
        CASE WHEN public.is_active_alpha(NEW.referred_by) THEN 10 ELSE 5 END,
        now()
      )
      ON CONFLICT (member_id) DO UPDATE
      SET referrer_id = EXCLUDED.referrer_id,
          rate = EXCLUDED.rate,
          captured_at = EXCLUDED.captured_at;
    ELSE
      DELETE FROM public.referral_reward_snapshots WHERE member_id = NEW.id;
    END IF;

    NEW.team_joined_at := CASE WHEN NEW.referred_by IS NULL THEN NULL ELSE now() END;

    IF auth.uid() IS NOT NULL THEN
      INSERT INTO public.admin_audit(actor_id, action, target)
      VALUES (
        auth.uid(),
        'team_change',
        jsonb_build_object(
          'member', NEW.id,
          'previous_leader', OLD.referred_by,
          'new_leader', NEW.referred_by
        )::text
      );
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

-- Alpha candidates may be sponsored by an ordinary active Nano/Alpha member,
-- or by the designated active BITKERN admin system sponsor.
CREATE OR REPLACE FUNCTION public.guard_team_role()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  sponsor uuid;
BEGIN
  PERFORM pg_advisory_xact_lock(726281);

  IF TG_OP IN ('DELETE', 'UPDATE') THEN
    IF OLD.role = 'alpha'
       AND (TG_OP = 'DELETE' OR NEW.role <> 'alpha' OR NEW.user_id <> OLD.user_id)
       AND EXISTS (
         SELECT 1 FROM public.profiles WHERE referred_by = OLD.user_id
       ) THEN
      RAISE EXCEPTION 'Reassign this Alpha downline before changing their role';
    END IF;
  END IF;

  IF TG_OP IN ('INSERT', 'UPDATE') THEN
    IF NEW.role = 'alpha' THEN
      SELECT referred_by INTO sponsor
      FROM public.profiles
      WHERE id = NEW.user_id;

      IF sponsor IS NULL OR NOT EXISTS (
        SELECT 1
        FROM public.profiles p
        WHERE p.id = sponsor
          AND p.status = 'active'
          AND (
            (
              p.id = public.bitkern_system_sponsor_id()
              AND public.has_role(p.id, 'admin')
            )
            OR (
              public.is_team_member(p.id)
              AND NOT public.has_role(p.id, 'admin')
            )
          )
      ) THEN
        RAISE EXCEPTION 'An Alpha must have an active Nano or Alpha sponsor, or the designated BITKERN system sponsor';
      END IF;

      -- Existing children retain their Nano 5% referral treatment.
      INSERT INTO public.referral_reward_snapshots(member_id, referrer_id, rate, captured_at)
      SELECT p.id, NEW.user_id, 5, coalesce(p.team_joined_at, p.created_at, now())
      FROM public.profiles p
      WHERE p.referred_by = NEW.user_id
      ON CONFLICT (member_id) DO UPDATE
      SET referrer_id = EXCLUDED.referrer_id,
          rate = 5;

      UPDATE public.team_requests
      SET status = 'cancelled', responded_at = now()
      WHERE member_id = NEW.user_id AND status = 'pending';

    ELSIF NEW.role = 'admin' THEN
      PERFORM set_config('bitkern.allow_referral', 'on', true);
      UPDATE public.profiles
      SET referred_by = NULL
      WHERE id = NEW.user_id AND referred_by IS NOT NULL;
      PERFORM set_config('bitkern.allow_referral', '', true);

      UPDATE public.team_requests
      SET status = 'cancelled', responded_at = now()
      WHERE member_id = NEW.user_id AND status = 'pending';
    END IF;
  END IF;

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;

-- Replace both historical trigger names with exactly one canonical trigger.
DROP TRIGGER IF EXISTS enforce_team_role ON public.user_roles;
DROP TRIGGER IF EXISTS enforce_team_role_update ON public.user_roles;
CREATE TRIGGER enforce_team_role
BEFORE INSERT OR UPDATE OR DELETE ON public.user_roles
FOR EACH ROW EXECUTE FUNCTION public.guard_team_role();

-- Sponsorless candidates are attached to the designated system sponsor before
-- the Alpha role insert. Existing non-null sponsors are never overwritten.
-- The system sponsor is a structural referral root; admins do not earn
-- referral commissions under the existing team-member commission rules.
CREATE OR REPLACE FUNCTION public.admin_set_role(_user_id uuid, _role public.app_role)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  referrer uuid;
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Forbidden';
  END IF;

  IF _user_id = auth.uid() AND _role <> 'admin' THEN
    RETURN false;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = _user_id) THEN
    RETURN false;
  END IF;

  IF _role = 'alpha' THEN
    SELECT referred_by INTO referrer
    FROM public.profiles
    WHERE id = _user_id
    FOR UPDATE;

    IF referrer IS NULL THEN
      IF NOT EXISTS (
        SELECT 1
        FROM public.profiles p
        WHERE p.id = public.bitkern_system_sponsor_id()
          AND p.status = 'active'
          AND public.has_role(p.id, 'admin')
      ) THEN
        RETURN false;
      END IF;

      PERFORM set_config('bitkern.allow_system_sponsor', 'on', true);
      UPDATE public.profiles
      SET referred_by = public.bitkern_system_sponsor_id()
      WHERE id = _user_id AND referred_by IS NULL;
      PERFORM set_config('bitkern.allow_system_sponsor', '', true);

      SELECT referred_by INTO referrer
      FROM public.profiles
      WHERE id = _user_id;
    END IF;

    IF referrer = public.bitkern_system_sponsor_id() THEN
      IF NOT EXISTS (
        SELECT 1
        FROM public.profiles p
        WHERE p.id = referrer
          AND p.status = 'active'
          AND public.has_role(p.id, 'admin')
      ) THEN
        RETURN false;
      END IF;
    ELSIF NOT EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE p.id = referrer
        AND p.status = 'active'
        AND public.is_team_member(p.id)
        AND NOT public.has_role(p.id, 'admin')
    ) THEN
      RETURN false;
    END IF;
  END IF;

  DELETE FROM public.user_roles WHERE user_id = _user_id;
  INSERT INTO public.user_roles(user_id, role) VALUES (_user_id, _role);

  INSERT INTO public.admin_audit(actor_id, action, target)
  VALUES (auth.uid(), 'set_role', _user_id::text);

  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_set_role(uuid, public.app_role) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_set_role(uuid, public.app_role) TO authenticated;

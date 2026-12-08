-- Permit every admin-approved Nano-to-Alpha upgrade, independent of downline count
-- or the status/eligibility of an existing personal sponsor.
-- Existing sponsor edges are retained. Sponsorless members receive the
-- designated BITKERN system sponsor. Alpha downgrade protection remains intact.

CREATE OR REPLACE FUNCTION public.guard_team_role()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  sponsor uuid;
  admin_alpha_upgrade boolean :=
    coalesce(current_setting('bitkern.admin_alpha_upgrade', true), '') = 'on';
BEGIN
  PERFORM pg_advisory_xact_lock(726281);

  IF TG_OP IN ('DELETE', 'UPDATE') THEN
    -- Only an admin_set_role(..., 'alpha') transaction may bypass this guard.
    -- Ordinary Alpha downgrades with downlines remain blocked.
    IF OLD.role = 'alpha'
       AND NOT admin_alpha_upgrade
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

      -- Admin-approved Alpha upgrades are not blocked by personal sponsor
      -- status. Direct/non-admin role writes still require a valid sponsor.
      IF NOT admin_alpha_upgrade AND (
        sponsor IS NULL OR NOT EXISTS (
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
        )
      ) THEN
        RAISE EXCEPTION 'An Alpha must have an active Nano or Alpha sponsor, or the designated BITKERN system sponsor';
      END IF;

      -- Every pre-existing downline retains Nano's permanent 5% treatment.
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

    -- A missing sponsor is filled structurally. Never overwrite an existing
    -- sponsor, even if that sponsor is now inactive or no longer team-eligible.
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
    END IF;
  END IF;

  -- This transaction-local flag is set only inside this admin-authorized RPC.
  -- It allows Alpha assignment while retaining the trigger's 5% child snapshots.
  IF _role = 'alpha' THEN
    PERFORM set_config('bitkern.admin_alpha_upgrade', 'on', true);
  END IF;

  DELETE FROM public.user_roles WHERE user_id = _user_id;
  INSERT INTO public.user_roles(user_id, role) VALUES (_user_id, _role);

  IF _role = 'alpha' THEN
    PERFORM set_config('bitkern.admin_alpha_upgrade', '', true);
  END IF;

  INSERT INTO public.admin_audit(actor_id, action, target)
  VALUES (auth.uid(), 'set_role', _user_id::text);

  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_set_role(uuid, public.app_role) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_set_role(uuid, public.app_role) TO authenticated;

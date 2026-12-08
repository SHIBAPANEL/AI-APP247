-- Preserve the referral reward tier that applied when each member joined a referrer.
-- Nano referrals remain at 5% after the referrer is promoted to Alpha.
-- Referrals created after the promotion capture Alpha's 10% first-deposit rule.
-- Existing commission rates and amounts are never recalculated; original reversal handling is preserved.

CREATE TABLE IF NOT EXISTS public.referral_reward_snapshots (
  member_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  referrer_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  rate numeric(5,2) NOT NULL CHECK (rate IN (5, 10)),
  captured_at timestamptz NOT NULL DEFAULT now(),
  CHECK (member_id <> referrer_id)
);

ALTER TABLE public.referral_reward_snapshots ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.referral_reward_snapshots FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.referral_reward_snapshots TO service_role;
CREATE INDEX IF NOT EXISTS referral_reward_snapshots_referrer_idx
  ON public.referral_reward_snapshots(referrer_id);

-- Backfill the current referral graph without touching historical payout rows.
-- A prior promotion after the referral edge was formed means that edge remains Nano.
-- Existing commission snapshots provide a stronger historical signal when available.
INSERT INTO public.referral_reward_snapshots(member_id, referrer_id, rate, captured_at)
SELECT
  child.id,
  sponsor.id,
  CASE
    WHEN public.has_role(sponsor.id, 'alpha') THEN
      CASE
        WHEN promotion.promoted_at IS NOT NULL
         AND promotion.promoted_at > coalesce(child.team_joined_at, edge.linked_at, child.created_at)
          THEN 5
        ELSE coalesce(history.rate, 10)
      END
    ELSE coalesce(history.rate, 5)
  END,
  coalesce(child.team_joined_at, edge.linked_at, child.created_at, now())
FROM public.profiles child
JOIN public.profiles sponsor ON sponsor.id = child.referred_by
LEFT JOIN LATERAL (
  SELECT max(a.created_at) AS linked_at
  FROM public.admin_audit a
  WHERE a.action IN ('team_change', 'referral_signup', 'admin_team_assignment')
    AND CASE a.action
      WHEN 'team_change' THEN
        (a.target::jsonb ->> 'member') = child.id::text
        AND (a.target::jsonb ->> 'new_leader') = sponsor.id::text
      WHEN 'referral_signup' THEN
        (a.target::jsonb ->> 'member') = child.id::text
        AND (a.target::jsonb ->> 'referrer') = sponsor.id::text
      WHEN 'admin_team_assignment' THEN
        (a.target::jsonb ->> 'member') = child.id::text
        AND (a.target::jsonb ->> 'new_leader') = sponsor.id::text
      ELSE false
    END
) edge ON true
LEFT JOIN LATERAL (
  SELECT dcs.rate
  FROM public.deposit_commission_snapshots dcs
  JOIN public.deposits d ON d.id = dcs.deposit_id
  WHERE d.user_id = child.id
    AND dcs.alpha_id = sponsor.id
    AND dcs.rate IN (5, 10)
    AND dcs.confirmed_at >= coalesce(child.team_joined_at, edge.linked_at, child.created_at)
  ORDER BY dcs.confirmed_at, dcs.deposit_id
  LIMIT 1
) history ON true
LEFT JOIN LATERAL (
  SELECT max(events.event_at) AS promoted_at
  FROM (
    SELECT max(a.created_at) AS event_at
    FROM public.admin_audit a
    WHERE a.action = 'set_role' AND a.target = sponsor.id::text
    UNION ALL
    SELECT max(n.reviewed_at) AS event_at
    FROM public.alpha_nominations n
    WHERE n.nominee_id = sponsor.id AND n.status = 'approved'
  ) events
) promotion ON true
WHERE child.referred_by IS NOT NULL
ON CONFLICT (member_id) DO NOTHING;

DO $backfill_check$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM public.profiles child
    WHERE child.referred_by IS NOT NULL
      AND NOT EXISTS (
        SELECT 1
        FROM public.referral_reward_snapshots reward
        WHERE reward.member_id = child.id
          AND reward.referrer_id = child.referred_by
      )
  ) THEN
    RAISE EXCEPTION 'Referral reward-tier backfill is incomplete; no commission changes were applied';
  END IF;
END;
$backfill_check$;

-- Every path that attaches or changes a referral edge goes through this trigger:
-- signup, referral username, accepted application/invitation and admin reassignment.
CREATE OR REPLACE FUNCTION public.guard_team_edge()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.referred_by IS DISTINCT FROM OLD.referred_by THEN
    IF NEW.referred_by IS NOT NULL THEN
      IF NOT public.is_team_member(NEW.id) OR NOT EXISTS (
        SELECT 1
        FROM public.profiles p
        WHERE p.id = NEW.referred_by
          AND p.status = 'active'
          AND public.is_team_member(p.id)
          AND NOT public.has_role(p.id, 'admin')
      ) OR NEW.id = NEW.referred_by THEN
        RAISE EXCEPTION 'Referral must point to another active member';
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

-- Keep Alpha role protection, but allow an active Nano or Alpha sponsor.
-- On Nano -> Alpha promotion, lock all already-attached direct referrals at 5%.
-- Pending requests retain the existing cancelled/responded_at behaviour.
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
          AND public.is_team_member(p.id)
          AND NOT public.has_role(p.id, 'admin')
      ) THEN
        RAISE EXCEPTION 'An Alpha must have an active Nano or Alpha sponsor';
      END IF;

      -- A person is still Nano immediately before their first Alpha role insert.
      -- Existing children keep the Nano 5% rate; new edges capture Alpha 10%.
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
-- The original guard was installed for UPDATE only, but role changes use
-- DELETE + INSERT. Cover all three events so promotion and downgrade safeguards
-- cannot be bypassed by the existing role-management functions.
DROP TRIGGER IF EXISTS enforce_team_role_update ON public.user_roles;
CREATE TRIGGER enforce_team_role_update
BEFORE INSERT OR UPDATE OR DELETE ON public.user_roles
FOR EACH ROW EXECUTE FUNCTION public.guard_team_role();

-- Use the immutable referral-edge rate, not the referrer's current role.
-- Nano's 5% applies on each confirmed deposit; Alpha's 10% applies to the
-- referred member's first confirmed deposit only, as established in migration 0029.
CREATE OR REPLACE FUNCTION public.capture_deposit_commission()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  referrer uuid;
  pct numeric;
  captured uuid;
  has_prior_confirmed_deposit boolean;
BEGIN
  PERFORM pg_advisory_xact_lock(726281);

  IF TG_OP = 'UPDATE'
     AND EXISTS (
       SELECT 1 FROM public.deposit_commission_snapshots WHERE deposit_id = NEW.id
     ) THEN
    IF NEW.amount IS DISTINCT FROM OLD.amount
       OR NEW.asset IS DISTINCT FROM OLD.asset
       OR NEW.user_id IS DISTINCT FROM OLD.user_id THEN
      RAISE EXCEPTION 'Confirmed deposit details are immutable';
    END IF;

    IF NEW.status NOT IN ('confirmed', 'completed', 'approved') THEN
      UPDATE public.deposit_commission_snapshots
      SET reversed_at = coalesce(reversed_at, now())
      WHERE deposit_id = NEW.id;

      UPDATE public.commissions
      SET status = 'reversed'
      WHERE deposit_id = NEW.id;
    END IF;
    RETURN NEW;
  END IF;

  IF NEW.status NOT IN ('confirmed', 'completed', 'approved')
     OR NEW.amount IS NULL
     OR NEW.amount <= 0
     OR NEW.amount::text IN ('NaN', 'Infinity', '-Infinity') THEN
    RETURN NEW;
  END IF;

  SELECT p.referred_by, reward.rate
  INTO referrer, pct
  FROM public.profiles p
  LEFT JOIN public.referral_reward_snapshots reward
    ON reward.member_id = p.id
   AND reward.referrer_id = p.referred_by
  WHERE p.id = NEW.user_id
    AND p.status = 'active'
    AND public.is_team_member(p.id);

  IF referrer IS NOT NULL AND NOT EXISTS (
    SELECT 1
    FROM public.profiles r
    WHERE r.id = referrer
      AND r.status = 'active'
      AND public.is_team_member(r.id)
  ) THEN
    referrer := NULL;
    pct := NULL;
  END IF;

  IF referrer IS NULL THEN
    pct := 0;
  ELSE
    -- All valid edges are backfilled/captured. A missing legacy snapshot
    -- defaults conservatively to Nano rather than granting an unintended 10%.
    pct := coalesce(pct, 5);

    IF pct = 10 THEN
      SELECT EXISTS (
        SELECT 1
        FROM public.deposits d
        WHERE d.user_id = NEW.user_id
          AND d.id <> NEW.id
          AND d.status IN ('confirmed', 'completed', 'approved')
      ) INTO has_prior_confirmed_deposit;

      IF has_prior_confirmed_deposit THEN
        pct := 0;
      END IF;
    ELSE
      pct := 5;
    END IF;
  END IF;

  INSERT INTO public.deposit_commission_snapshots(deposit_id, alpha_id, rate, deposit_amount, asset)
  VALUES (NEW.id, referrer, pct, NEW.amount, NEW.asset)
  ON CONFLICT DO NOTHING
  RETURNING deposit_id INTO captured;

  IF captured IS NOT NULL AND referrer IS NOT NULL AND pct > 0 THEN
    INSERT INTO public.commissions(
      user_id, from_user_id, level, amount, asset, status, deposit_id, rate_snapshot, category
    )
    VALUES (
      referrer,
      NEW.user_id,
      1,
      round(NEW.amount * pct / 100, 8),
      NEW.asset,
      'eligible',
      NEW.id,
      pct,
      CASE WHEN pct = 10 THEN 'direct_first_deposit' ELSE 'direct_deposit' END
    )
    ON CONFLICT DO NOTHING;
  END IF;

  RETURN NEW;
END;
$$;

-- Preserve the existing admin role-change contract and audit behaviour.
-- The role trigger above preserves current downlines and their Nano rate.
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
    WHERE id = _user_id;

    IF referrer IS NULL OR NOT EXISTS (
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

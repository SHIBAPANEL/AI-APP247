-- Cumulative Alpha loyalty qualification based on completed direct-referral staking periods.
-- Attribution is snapshotted when a position is activated so later team reassignment
-- cannot rewrite the Alpha who originally referred the staker.

ALTER TABLE public.positions
  ADD COLUMN IF NOT EXISTS alpha_referrer_id_at_start uuid REFERENCES public.profiles(id) ON DELETE SET NULL;

CREATE OR REPLACE FUNCTION public.capture_position_alpha_referrer()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.daily_rate_snapshot IS NOT NULL AND NEW.alpha_referrer_id_at_start IS NULL THEN
    SELECT p.referred_by INTO NEW.alpha_referrer_id_at_start
    FROM public.profiles p
    WHERE p.id = NEW.user_id AND p.referred_by IS NOT NULL
      AND public.is_active_alpha(p.referred_by);
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.capture_position_alpha_referrer() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS position_alpha_referrer_snapshot ON public.positions;
CREATE TRIGGER position_alpha_referrer_snapshot
  BEFORE INSERT ON public.positions FOR EACH ROW
  EXECUTE FUNCTION public.capture_position_alpha_referrer();

CREATE OR REPLACE FUNCTION public.protect_position_alpha_referrer_snapshot()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.alpha_referrer_id_at_start IS DISTINCT FROM OLD.alpha_referrer_id_at_start THEN
    RAISE EXCEPTION 'Position referral attribution is immutable';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.protect_position_alpha_referrer_snapshot() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS position_alpha_referrer_immutable ON public.positions;
CREATE TRIGGER position_alpha_referrer_immutable
  BEFORE UPDATE OF alpha_referrer_id_at_start ON public.positions
  FOR EACH ROW EXECUTE FUNCTION public.protect_position_alpha_referrer_snapshot();

-- Each referred person counts once per duration after completing at least one
-- position of that duration. Maturity and principal release do not erase credit.
-- Legacy positions without a trustworthy referral snapshot are excluded.
CREATE OR REPLACE FUNCTION public.admin_alpha_loyalty_progress()
RETURNS TABLE(alpha_id uuid, qualified_90_days bigint, qualified_180_days bigint, qualified_365_days bigint)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Forbidden';
  END IF;
  RETURN QUERY
  SELECT a.id,
    count(DISTINCT s.user_id) FILTER (WHERE s.matures_at - s.started_at >= interval '90 days'),
    count(DISTINCT s.user_id) FILTER (WHERE s.matures_at - s.started_at >= interval '180 days'),
    count(DISTINCT s.user_id) FILTER (WHERE s.matures_at - s.started_at >= interval '365 days')
  FROM public.profiles a
  LEFT JOIN public.positions s
    ON s.alpha_referrer_id_at_start = a.id
   AND s.status = 'completed'
   AND s.started_at IS NOT NULL AND s.matures_at IS NOT NULL
   AND s.matures_at <= now()
  WHERE public.has_role(a.id, 'alpha') AND NOT public.has_role(a.id, 'admin')
  GROUP BY a.id;
END;
$$;
REVOKE ALL ON FUNCTION public.admin_alpha_loyalty_progress() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_alpha_loyalty_progress() TO authenticated;

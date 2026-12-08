-- Admin decision workflow for reviewed Alpha programme awards.
-- Approval moves a pending reviewed award into eligible earnings only; the
-- existing earnings-only withdrawal process remains the sole payout route.

CREATE OR REPLACE FUNCTION public.admin_review_alpha_award(
  _id uuid,
  _approve boolean,
  _reason text
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  award public.commissions%rowtype;
  clean_reason text := trim(coalesce(_reason, ''));
  next_status text;
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Forbidden';
  END IF;

  IF _id IS NULL OR _approve IS NULL OR length(clean_reason) < 3 THEN
    RETURN 'reason_required';
  END IF;

  SELECT user_id INTO award.user_id
  FROM public.commissions
  WHERE id = _id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN 'not_found';
  END IF;

  -- Match the same member lock used by withdrawal reservations and payouts.
  PERFORM 1 FROM public.profiles WHERE id = award.user_id FOR UPDATE;

  SELECT * INTO award
  FROM public.commissions
  WHERE id = _id
  FOR UPDATE;

  IF award.status <> 'pending' THEN
    RETURN 'already_reviewed';
  END IF;

  IF award.from_user_id IS NOT NULL
     OR award.deposit_id IS NOT NULL
     OR award.category NOT IN ('milestone', 'loyalty', 'marketing', 'qualitative', 'lineage')
     OR award.award_reason IS NULL THEN
    RETURN 'invalid_award';
  END IF;

  next_status := CASE WHEN _approve THEN 'eligible' ELSE 'forfeited' END;

  UPDATE public.commissions
  SET status = next_status
  WHERE id = _id AND status = 'pending';

  IF NOT FOUND THEN
    RETURN 'already_reviewed';
  END IF;

  INSERT INTO public.admin_audit(actor_id, action, target)
  VALUES (
    auth.uid(),
    CASE WHEN _approve THEN 'alpha_programme_award_approved' ELSE 'alpha_programme_award_rejected' END,
    jsonb_build_object(
      'commission_id', _id,
      'member_id', award.user_id,
      'category', award.category,
      'amount', award.amount,
      'asset', award.asset,
      'previous_status', 'pending',
      'new_status', next_status,
      'decision_reason', left(clean_reason, 1000),
      'funds_moved', false
    )::text
  );

  RETURN CASE WHEN _approve THEN 'approved' ELSE 'rejected' END;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_review_alpha_award(uuid, boolean, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_review_alpha_award(uuid, boolean, text) TO authenticated;

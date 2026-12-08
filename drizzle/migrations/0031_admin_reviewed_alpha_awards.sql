-- Record an administrator-reviewed Alpha programme award without moving funds.
-- The resulting commission remains pending until the existing payout workflow
-- explicitly processes it. The reason is retained in the admin audit log.

CREATE OR REPLACE FUNCTION public.admin_reviewed_award(
  _alpha uuid,
  _category text,
  _amount numeric,
  _asset text,
  _reason text
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  clean_category text := lower(trim(coalesce(_category, '')));
  clean_asset text := upper(trim(coalesce(_asset, '')));
  clean_reason text := trim(coalesce(_reason, ''));
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Forbidden';
  END IF;

  IF _alpha IS NULL OR NOT public.is_active_alpha(_alpha) THEN
    RETURN 'active_alpha_required';
  END IF;

  IF clean_category NOT IN ('milestone', 'loyalty', 'marketing', 'qualitative', 'lineage') THEN
    RETURN 'invalid_category';
  END IF;

  IF _amount IS NULL OR _amount::text IN ('NaN', 'Infinity', '-Infinity')
     OR _amount <= 0 OR _amount > 1000000000000 THEN
    RETURN 'invalid_amount';
  END IF;

  IF clean_asset !~ '^[A-Z0-9]{2,12}$' THEN
    RETURN 'invalid_asset';
  END IF;

  IF length(clean_reason) < 10 THEN
    RETURN 'reason_required';
  END IF;

  INSERT INTO public.commissions (
    user_id, from_user_id, level, amount, asset, status, category, award_reason
  )
  VALUES (
    _alpha, NULL, 1, round(_amount, 8), clean_asset, 'pending', clean_category, left(clean_reason, 1000)
  );

  INSERT INTO public.admin_audit(actor_id, action, target)
  VALUES (
    auth.uid(),
    'alpha_programme_award_recorded',
    jsonb_build_object(
      'alpha_id', _alpha,
      'category', clean_category,
      'amount', round(_amount, 8),
      'asset', clean_asset,
      'reason', left(clean_reason, 1000),
      'status', 'pending',
      'funds_moved', false
    )::text
  );

  RETURN 'recorded';
END;
$$;

REVOKE ALL ON FUNCTION public.admin_reviewed_award(uuid, text, numeric, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_reviewed_award(uuid, text, numeric, text, text) TO authenticated;

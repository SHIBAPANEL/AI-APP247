-- Allow members to extend an active bot subscription: a paid 30-day period starts at the current end date (or now if ended), capped at maturity.
CREATE OR REPLACE FUNCTION public.continue_bot_subscription(_id uuid) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE p public.positions%rowtype; last_end timestamptz; start_at timestamptz; BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Forbidden'; END IF;
 PERFORM pg_advisory_xact_lock(726282); PERFORM 1 FROM public.profiles WHERE id=auth.uid() FOR UPDATE;
 IF NOT public.deposit_member_eligible(auth.uid()) THEN RETURN 'not_eligible'; END IF;
 SELECT * INTO p FROM public.positions WHERE id=_id AND user_id=auth.uid() FOR UPDATE;
 IF NOT FOUND OR p.monthly_fee_snapshot IS NULL THEN RETURN 'not_found'; END IF;
 IF p.matures_at<=now() OR p.status NOT IN ('active','locked') THEN RETURN 'matured'; END IF;
 SELECT max(ends_at) INTO last_end FROM public.bot_subscription_periods WHERE position_id=_id;
 start_at:=greatest(coalesce(last_end,now()),now());
 IF start_at>=p.matures_at THEN RETURN 'fully_covered'; END IF;
 IF public.staking_wallet(auth.uid())<p.monthly_fee_snapshot THEN RETURN 'insufficient_wallet'; END IF;
 IF p.monthly_fee_snapshot>0 THEN INSERT INTO public.wallet_adjustments(user_id,admin_id,direction,amount,asset,reason) VALUES(auth.uid(),auth.uid(),'debit',p.monthly_fee_snapshot,'USDT','Bot continuation: '||_id::text||':'||now()::text); END IF;
 INSERT INTO public.bot_subscription_periods(position_id,user_id,starts_at,ends_at,fee,kind) VALUES(_id,auth.uid(),start_at,least(start_at+interval '30 days',p.matures_at),p.monthly_fee_snapshot,'paid');
 RETURN CASE WHEN last_end>now() THEN 'extended' ELSE 'renewed' END; END; $$;
REVOKE ALL ON FUNCTION public.continue_bot_subscription(uuid) FROM PUBLIC,anon; GRANT EXECUTE ON FUNCTION public.continue_bot_subscription(uuid) TO authenticated;

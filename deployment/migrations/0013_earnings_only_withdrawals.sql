ALTER TABLE public.withdrawals ADD COLUMN IF NOT EXISTS reference text;
ALTER TABLE public.withdrawals ADD COLUMN IF NOT EXISTS review_reason text;
ALTER TABLE public.withdrawals ADD COLUMN IF NOT EXISTS completed_at timestamptz;
CREATE UNIQUE INDEX IF NOT EXISTS withdrawal_payout_reference_unique ON public.withdrawals(network,lower(reference)) WHERE reference IS NOT NULL;

CREATE OR REPLACE FUNCTION public.withdrawal_available(_id uuid) RETURNS numeric LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 WITH totals AS (SELECT
 coalesce((SELECT sum(amount) FROM public.commissions WHERE user_id=_id AND asset='USDT' AND status IN ('eligible','paid')),0) AS earnings,
 coalesce((SELECT sum(amount) FROM public.withdrawals WHERE user_id=_id AND asset='USDT' AND status IN ('requested','approved','paid')),0) AS outgoing,
 coalesce((SELECT sum(amount) FROM public.deposits WHERE user_id=_id AND asset='USDT' AND status='confirmed'),0) AS funding,
 coalesce((SELECT sum(amount) FROM public.positions WHERE user_id=_id AND asset='USDT' AND status IN ('active','locked')),0) AS locked,
 coalesce((SELECT sum(CASE WHEN direction='credit' THEN amount ELSE -amount END) FROM public.wallet_adjustments WHERE user_id=_id AND asset='USDT'),0) AS adjustments)
 SELECT greatest(0,least(earnings-outgoing,funding-locked+adjustments+earnings-outgoing)) FROM totals;
$$;
REVOKE ALL ON FUNCTION public.withdrawal_available(uuid) FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION public.withdrawal_member_eligible(_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT EXISTS(SELECT 1 FROM public.profiles p WHERE p.id=_id AND p.status='active' AND (public.has_role(_id,'admin') OR EXISTS(SELECT 1 FROM public.kyc_submissions k WHERE k.user_id=_id AND k.status='approved')));
$$;
REVOKE ALL ON FUNCTION public.withdrawal_member_eligible(uuid) FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION public.my_withdrawal_balance() RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Forbidden'; END IF;
 RETURN jsonb_build_object('available',public.withdrawal_available(auth.uid()),'eligible',public.withdrawal_member_eligible(auth.uid()));
END; $$;
REVOKE ALL ON FUNCTION public.my_withdrawal_balance() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.my_withdrawal_balance() TO authenticated;

CREATE OR REPLACE FUNCTION public.request_earnings_withdrawal(_id uuid,_amount numeric,_network text,_address text) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE existing public.withdrawals%rowtype;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Forbidden'; END IF;
 PERFORM 1 FROM public.profiles WHERE id=auth.uid() FOR UPDATE;
 IF NOT public.withdrawal_member_eligible(auth.uid()) THEN RETURN 'not_eligible'; END IF;
 IF _id IS NULL OR _amount IS NULL OR _amount<=0 OR _amount>1000000000 OR _amount<>round(_amount,8) THEN RETURN 'invalid_amount'; END IF;
 IF _network IS NULL OR _address IS NULL OR NOT (
 (_network IN ('BEP20','ERC20') AND trim(_address)~'^0x[0-9a-fA-F]{40}$') OR
 (_network='TRC20' AND trim(_address)~'^T[1-9A-HJ-NP-Za-km-z]{33}$') OR
 (_network='SOL' AND trim(_address)~'^[1-9A-HJ-NP-Za-km-z]{32,44}$')) THEN RETURN 'invalid_address'; END IF;
 SELECT * INTO existing FROM public.withdrawals WHERE id=_id;
 IF FOUND THEN
  IF existing.user_id=auth.uid() AND existing.amount=_amount AND existing.network=_network AND existing.address=trim(_address) THEN RETURN 'already_submitted'; END IF;
  RETURN 'not_found';
 END IF;
 IF _amount>public.withdrawal_available(auth.uid()) THEN RETURN 'insufficient_earnings'; END IF;
 INSERT INTO public.withdrawals(id,user_id,asset,network,amount,address,status) VALUES(_id,auth.uid(),'USDT',_network,_amount,trim(_address),'requested');
 RETURN 'requested';
END; $$;
REVOKE ALL ON FUNCTION public.request_earnings_withdrawal(uuid,numeric,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.request_earnings_withdrawal(uuid,numeric,text,text) TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_review_withdrawal(_id uuid,_action text,_reason text,_reference text) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE w public.withdrawals%rowtype; member_id uuid;
BEGIN
 IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Forbidden'; END IF;
 SELECT user_id INTO member_id FROM public.withdrawals WHERE id=_id;
 IF member_id IS NULL THEN RETURN 'not_found'; END IF;
 PERFORM 1 FROM public.profiles WHERE id=member_id FOR UPDATE;
 SELECT * INTO w FROM public.withdrawals WHERE id=_id FOR UPDATE;
 IF w.status NOT IN ('requested','approved') THEN RETURN 'already_reviewed'; END IF;
 IF _action='reject' THEN
  IF length(trim(coalesce(_reason,'')))<3 THEN RETURN 'reason_required'; END IF;
  UPDATE public.withdrawals SET status='rejected',review_reason=left(trim(_reason),1000),reviewed_at=now(),reviewed_by=auth.uid() WHERE id=_id;
 ELSIF _action IN ('approve','complete') THEN
  IF NOT public.withdrawal_member_eligible(w.user_id) THEN RETURN 'not_eligible'; END IF;
  -- Remove this reservation temporarily within this transaction for a fresh backing check.
  UPDATE public.withdrawals SET status='cancelled' WHERE id=_id;
  IF w.amount>public.withdrawal_available(w.user_id) THEN
   UPDATE public.withdrawals SET status=w.status WHERE id=_id;
   RETURN 'insufficient_earnings';
  END IF;
  UPDATE public.withdrawals SET status=w.status WHERE id=_id;
  IF _action='approve' THEN
   IF w.status<>'requested' THEN RETURN 'already_reviewed'; END IF;
   UPDATE public.withdrawals SET status='approved',review_reason=left(trim(coalesce(_reason,'')),1000),reviewed_at=now(),reviewed_by=auth.uid() WHERE id=_id;
  ELSE
   IF w.status<>'approved' THEN RETURN 'already_reviewed'; END IF;
   IF _reference IS NULL OR NOT ((w.network IN ('BEP20','ERC20') AND trim(_reference)~'^0x[0-9a-fA-F]{64}$') OR (w.network='TRC20' AND trim(_reference)~'^[0-9a-fA-F]{64}$') OR (w.network='SOL' AND trim(_reference)~'^[1-9A-HJ-NP-Za-km-z]{64,88}$')) THEN RETURN 'invalid_reference'; END IF;
   IF EXISTS(SELECT 1 FROM public.withdrawals WHERE network=w.network AND lower(reference)=lower(trim(_reference))) THEN RETURN 'duplicate_reference'; END IF;
   UPDATE public.withdrawals SET status='paid',reference=trim(_reference),completed_at=now(),reviewed_at=now(),reviewed_by=auth.uid() WHERE id=_id;
  END IF;
 ELSE RETURN 'already_reviewed'; END IF;
 INSERT INTO public.admin_audit(actor_id,action,target) VALUES(auth.uid(),'withdrawal_'||_action,_id::text);
 RETURN CASE _action WHEN 'complete' THEN 'paid' WHEN 'approve' THEN 'approved' ELSE 'rejected' END;
EXCEPTION WHEN unique_violation THEN RETURN 'duplicate_reference';
END; $$;
REVOKE ALL ON FUNCTION public.admin_review_withdrawal(uuid,text,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.admin_review_withdrawal(uuid,text,text,text) TO authenticated;

-- Serialize writes affecting backing against requests and review for that member.
CREATE OR REPLACE FUNCTION public.lock_withdrawal_backing() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF TG_OP='UPDATE' AND OLD.user_id<>NEW.user_id THEN RAISE EXCEPTION 'Ledger ownership is immutable'; END IF;
 PERFORM 1 FROM public.profiles WHERE id=CASE WHEN TG_OP='DELETE' THEN OLD.user_id ELSE NEW.user_id END FOR UPDATE;
 IF TG_OP='DELETE' THEN RETURN OLD; END IF;
 RETURN NEW;
END; $$;
REVOKE ALL ON FUNCTION public.lock_withdrawal_backing() FROM PUBLIC,anon,authenticated;
DROP TRIGGER IF EXISTS withdrawal_commission_lock ON public.commissions;
CREATE TRIGGER withdrawal_commission_lock BEFORE INSERT OR UPDATE OR DELETE ON public.commissions FOR EACH ROW EXECUTE FUNCTION public.lock_withdrawal_backing();
DROP TRIGGER IF EXISTS withdrawal_adjustment_lock ON public.wallet_adjustments;
CREATE TRIGGER withdrawal_adjustment_lock BEFORE INSERT OR UPDATE OR DELETE ON public.wallet_adjustments FOR EACH ROW EXECUTE FUNCTION public.lock_withdrawal_backing();
DROP TRIGGER IF EXISTS withdrawal_position_lock ON public.positions;
CREATE TRIGGER withdrawal_position_lock BEFORE INSERT OR UPDATE OR DELETE ON public.positions FOR EACH ROW EXECUTE FUNCTION public.lock_withdrawal_backing();
DROP TRIGGER IF EXISTS withdrawal_deposit_lock ON public.deposits;
CREATE TRIGGER withdrawal_deposit_lock BEFORE INSERT OR UPDATE OR DELETE ON public.deposits FOR EACH ROW EXECUTE FUNCTION public.lock_withdrawal_backing();
REVOKE INSERT,UPDATE,DELETE ON public.withdrawals FROM authenticated,anon;
GRANT SELECT ON public.withdrawals TO authenticated;
GRANT ALL ON public.withdrawals TO service_role;
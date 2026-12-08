-- Lower the minimum member earnings withdrawal to 10 USDT.
-- Keep the database RPC aligned with the application validation.
CREATE OR REPLACE FUNCTION public.request_earnings_withdrawal(_id uuid,_amount numeric,_network text,_address text) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE existing public.withdrawals%rowtype;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Forbidden'; END IF;
 PERFORM 1 FROM public.profiles WHERE id=auth.uid() FOR UPDATE;
 IF NOT public.withdrawal_member_eligible(auth.uid()) THEN RETURN 'not_eligible'; END IF;
 IF _id IS NULL OR _amount IS NULL OR _amount<10 OR _amount>1000000000 OR _amount<>round(_amount,8) THEN RETURN 'invalid_amount'; END IF;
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

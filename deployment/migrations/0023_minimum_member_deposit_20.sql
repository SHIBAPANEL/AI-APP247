-- Apply after 0022. Enforce 20 USDT minimum for new member deposits; existing deposits and admin funding are unchanged.
CREATE OR REPLACE FUNCTION public.submit_deposit_with_proof(_id uuid,_network text,_amount numeric,_wallet_version integer,_reference text,_proof_ref text) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE w public.deposit_wallets%rowtype; tx text;
BEGIN
 IF auth.uid() IS NULL OR NOT public.deposit_member_eligible(auth.uid()) THEN RETURN 'not_eligible'; END IF;
 IF _id IS NULL THEN RETURN 'not_found'; END IF;
 IF EXISTS(SELECT 1 FROM public.deposits WHERE id=_id) THEN RETURN 'already_submitted'; END IF;
 IF _amount IS NULL OR _amount<20 OR _amount>1000000000 OR round(_amount,8)<>_amount THEN RETURN 'invalid_amount'; END IF;
 SELECT * INTO w FROM public.deposit_wallets WHERE network=_network AND enabled FOR SHARE;
 IF w.network IS NULL OR w.version IS DISTINCT FROM _wallet_version THEN RETURN 'wallet_changed'; END IF;
 tx:=trim(coalesce(_reference,''));
 IF w.network IN ('BEP20','ERC20') THEN
  IF tx !~ '^0x[0-9A-Fa-f]{64}$' THEN RETURN 'invalid_reference'; END IF; tx:=lower(tx);
 ELSIF w.network='TRC20' THEN
  IF tx !~ '^[0-9A-Fa-f]{64}$' THEN RETURN 'invalid_reference'; END IF; tx:=lower(tx);
 ELSE
  IF tx !~ '^[1-9A-HJ-NP-Za-km-z]{64,88}$' THEN RETURN 'invalid_reference'; END IF;
 END IF;
 IF _proof_ref IS NULL OR length(_proof_ref)>200 OR _proof_ref !~ ('^'||auth.uid()::text||'/'||_id::text||'/[a-f0-9-]{36}\.(jpg|png|pdf)$')
 OR NOT EXISTS(SELECT 1 FROM storage.objects WHERE bucket_id='deposit-proofs' AND name=_proof_ref AND public.deposit_proof_metadata_valid(metadata)) THEN RETURN 'invalid_proof'; END IF;
 INSERT INTO public.deposits(id,user_id,asset,network,amount,status,wallet_network,wallet_version,receiving_address,reference,proof_ref,submitted_at,source)
 VALUES(_id,auth.uid(),'USDT',w.network,_amount,'pending',w.network,w.version,w.address,tx,_proof_ref,now(),'member');
 RETURN 'submitted';
EXCEPTION WHEN unique_violation THEN RETURN 'duplicate_transfer';
END $$;

REVOKE ALL ON FUNCTION public.submit_deposit_with_proof(uuid,text,numeric,integer,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.submit_deposit_with_proof(uuid,text,numeric,integer,text,text) TO authenticated;

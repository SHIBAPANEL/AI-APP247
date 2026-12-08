-- Apply after 0008_manual_deposits.sql. Safe to rerun.
REVOKE INSERT, UPDATE, DELETE ON public.deposits FROM PUBLIC, anon, authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.deposit_wallets FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.deposits, public.deposit_wallets TO authenticated;

CREATE OR REPLACE FUNCTION public.deposit_proof_metadata_valid(_metadata jsonb) RETURNS boolean
LANGUAGE sql IMMUTABLE SET search_path=public AS $$
 SELECT coalesce(_metadata->>'mimetype' IN ('image/jpeg','image/png','application/pdf')
 AND CASE WHEN _metadata->>'size' ~ '^[0-9]{1,10}$' THEN (_metadata->>'size')::bigint BETWEEN 1 AND 10485760 ELSE false END,false);
$$;

CREATE OR REPLACE FUNCTION public.submit_manual_deposit(_id uuid,_reference text,_proof_ref text) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE d public.deposits%rowtype; tx text;
BEGIN
 IF auth.uid() IS NULL OR NOT public.deposit_member_eligible(auth.uid()) THEN RETURN 'not_eligible'; END IF;
 SELECT * INTO d FROM public.deposits WHERE id=_id AND user_id=auth.uid() AND wallet_network IS NOT NULL FOR UPDATE;
 IF d.id IS NULL THEN RETURN 'not_found'; END IF;
 IF d.status='pending' THEN RETURN 'already_submitted'; END IF;
 IF d.status<>'awaiting_confirmation' THEN RETURN 'already_reviewed'; END IF;
 tx:=trim(coalesce(_reference,''));
 IF d.network IN ('BEP20','ERC20') THEN
  IF tx !~ '^0x[0-9A-Fa-f]{64}$' THEN RETURN 'invalid_reference'; END IF; tx:=lower(tx);
 ELSIF d.network='TRC20' THEN
  IF tx !~ '^[0-9A-Fa-f]{64}$' THEN RETURN 'invalid_reference'; END IF; tx:=lower(tx);
 ELSIF d.network='SOL' THEN
  IF tx !~ '^[1-9A-HJ-NP-Za-km-z]{64,88}$' THEN RETURN 'invalid_reference'; END IF;
 ELSE RETURN 'invalid_reference'; END IF;
 IF _proof_ref IS NULL OR length(_proof_ref)>200 OR _proof_ref !~ ('^'||auth.uid()::text||'/'||d.id::text||'/[a-f0-9-]{36}\.(jpg|png|pdf)$')
 OR NOT EXISTS(SELECT 1 FROM storage.objects WHERE bucket_id='deposit-proofs' AND name=_proof_ref AND public.deposit_proof_metadata_valid(metadata)) THEN RETURN 'invalid_proof'; END IF;
 UPDATE public.deposits SET reference=tx,proof_ref=_proof_ref,status='pending',submitted_at=now() WHERE id=d.id;
 RETURN 'submitted';
EXCEPTION WHEN unique_violation THEN RETURN 'duplicate_transfer';
END $$;
REVOKE ALL ON FUNCTION public.deposit_proof_metadata_valid(jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.deposit_proof_metadata_valid(jsonb) TO authenticated;
REVOKE ALL ON FUNCTION public.submit_manual_deposit(uuid,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.submit_manual_deposit(uuid,text,text) TO authenticated;

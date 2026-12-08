-- Manual USDT funding. Apply after 0000–0007; safe to rerun.
-- Receiving-wallet values are populated separately by 0008_deposit_wallets.sql.
CREATE TABLE IF NOT EXISTS public.deposit_wallets (
 network text PRIMARY KEY CHECK (network IN ('BEP20','ERC20','TRC20','SOL')),
 asset text NOT NULL DEFAULT 'USDT' CHECK (asset='USDT'),
 address text NOT NULL,
 enabled boolean NOT NULL DEFAULT false,
 instructions text NOT NULL DEFAULT '',
 version integer NOT NULL DEFAULT 1,
 updated_at timestamptz NOT NULL DEFAULT now(),
 updated_by uuid
);
GRANT SELECT ON public.deposit_wallets TO authenticated;
GRANT ALL ON public.deposit_wallets TO service_role;
ALTER TABLE public.deposit_wallets ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "authenticated receiving wallets" ON public.deposit_wallets;
CREATE POLICY "authenticated receiving wallets" ON public.deposit_wallets FOR SELECT TO authenticated USING (enabled OR public.has_role(auth.uid(),'admin'));

ALTER TABLE public.deposits ADD COLUMN IF NOT EXISTS wallet_network text REFERENCES public.deposit_wallets(network);
ALTER TABLE public.deposits ADD COLUMN IF NOT EXISTS wallet_version integer;
ALTER TABLE public.deposits ADD COLUMN IF NOT EXISTS receiving_address text;
ALTER TABLE public.deposits ADD COLUMN IF NOT EXISTS proof_ref text;
ALTER TABLE public.deposits ADD COLUMN IF NOT EXISTS review_reason text;
ALTER TABLE public.deposits ADD COLUMN IF NOT EXISTS submitted_at timestamptz;
CREATE UNIQUE INDEX IF NOT EXISTS manual_deposit_proof_unique ON public.deposits(proof_ref) WHERE proof_ref IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS manual_deposit_tx_unique ON public.deposits(network,reference) WHERE wallet_network IS NOT NULL AND reference IS NOT NULL;

CREATE OR REPLACE FUNCTION public.deposit_member_eligible(_id uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT EXISTS(SELECT 1 FROM public.profiles p WHERE p.id=_id AND p.status='active' AND public.is_team_member(p.id) AND public.is_active_alpha(p.referred_by))
 AND EXISTS(SELECT 1 FROM public.kyc_submissions k WHERE k.user_id=_id AND k.status='approved');
$$;

CREATE OR REPLACE FUNCTION public.admin_save_deposit_wallet(_network text,_address text,_enabled boolean,_instructions text,_expected_version integer) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE old_wallet public.deposit_wallets%rowtype;
BEGIN
 IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Forbidden'; END IF;
 IF _network IS NULL OR _network NOT IN ('BEP20','ERC20','TRC20','SOL') THEN RETURN 'invalid_network'; END IF;
 IF _address IS NULL OR (_network IN ('BEP20','ERC20') AND _address !~ '^0x[0-9A-Fa-f]{40}$') OR (_network='TRC20' AND _address !~ '^T[1-9A-HJ-NP-Za-km-z]{33}$') OR (_network='SOL' AND _address !~ '^[1-9A-HJ-NP-Za-km-z]{32,44}$') THEN RETURN 'invalid_address'; END IF;
 IF _enabled IS NULL OR length(coalesce(_instructions,''))>1000 THEN RETURN 'invalid_settings'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('deposit-wallet:'||_network,0));
 SELECT * INTO old_wallet FROM public.deposit_wallets WHERE network=_network FOR UPDATE;
 IF coalesce(old_wallet.version,0) IS DISTINCT FROM _expected_version THEN RETURN 'wallet_changed'; END IF;
 INSERT INTO public.deposit_wallets(network,address,enabled,instructions,updated_by) VALUES(_network,_address,_enabled,coalesce(_instructions,''),auth.uid())
 ON CONFLICT(network) DO UPDATE SET address=excluded.address,enabled=excluded.enabled,instructions=excluded.instructions,version=public.deposit_wallets.version+1,updated_at=now(),updated_by=auth.uid();
 INSERT INTO public.admin_audit(actor_id,action,target) VALUES(auth.uid(),'deposit_wallet_update',jsonb_build_object('network',_network,'previous_address',old_wallet.address,'address',_address,'enabled',_enabled)::text);
 RETURN 'saved';
END $$;

CREATE OR REPLACE FUNCTION public.create_manual_deposit(_network text,_amount numeric,_wallet_version integer) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE w public.deposit_wallets%rowtype; new_id uuid;
BEGIN
 IF auth.uid() IS NULL OR NOT public.deposit_member_eligible(auth.uid()) THEN RAISE EXCEPTION 'Complete team membership and identity verification first'; END IF;
 IF _amount IS NULL OR _amount<=0 OR _amount>1000000000 OR _amount::text IN ('NaN','Infinity','-Infinity') OR round(_amount,8)<>_amount THEN RAISE EXCEPTION 'Invalid amount'; END IF;
 SELECT * INTO w FROM public.deposit_wallets WHERE network=_network AND enabled FOR SHARE;
 IF w.network IS NULL OR w.version IS DISTINCT FROM _wallet_version THEN RAISE EXCEPTION 'Receiving wallet changed; refresh before transferring'; END IF;
 INSERT INTO public.deposits(user_id,asset,network,amount,status,wallet_network,wallet_version,receiving_address)
 VALUES(auth.uid(),'USDT',w.network,_amount,'awaiting_confirmation',w.network,w.version,w.address) RETURNING id INTO new_id;
 RETURN new_id;
END $$;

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
 OR NOT EXISTS(SELECT 1 FROM storage.objects WHERE bucket_id='deposit-proofs' AND name=_proof_ref AND metadata->>'mimetype' IN ('image/jpeg','image/png','application/pdf') AND (metadata->>'size')::bigint BETWEEN 1 AND 10485760) THEN RETURN 'invalid_proof'; END IF;
 UPDATE public.deposits SET reference=tx,proof_ref=_proof_ref,status='pending',submitted_at=now() WHERE id=d.id;
 RETURN 'submitted';
EXCEPTION WHEN unique_violation THEN RETURN 'duplicate_transfer';
END $$;

CREATE OR REPLACE FUNCTION public.admin_review_deposit(_id uuid,_approve boolean,_reason text) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE d public.deposits%rowtype;
BEGIN
 IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Forbidden'; END IF;
 IF _approve IS NULL OR length(trim(coalesce(_reason,'')))<3 OR length(_reason)>1000 THEN RETURN 'reason_required'; END IF;
 -- Lock hierarchy before deposit to match the commission trigger lock order.
 PERFORM pg_advisory_xact_lock(726281);
 SELECT * INTO d FROM public.deposits WHERE id=_id AND wallet_network IS NOT NULL FOR UPDATE;
 IF d.id IS NULL THEN RETURN 'not_found'; END IF;
 IF d.status<>'pending' THEN RETURN 'already_reviewed'; END IF;
 IF _approve AND NOT public.deposit_member_eligible(d.user_id) THEN RETURN 'not_eligible'; END IF;
 IF _approve AND (d.proof_ref IS NULL OR d.reference IS NULL OR NOT EXISTS(SELECT 1 FROM storage.objects WHERE bucket_id='deposit-proofs' AND name=d.proof_ref)) THEN RETURN 'invalid_proof'; END IF;
 UPDATE public.deposits SET status=CASE WHEN _approve THEN 'confirmed' ELSE 'rejected' END,review_reason=trim(_reason),reviewed_by=auth.uid(),reviewed_at=now() WHERE id=d.id;
 INSERT INTO public.admin_audit(actor_id,action,target) VALUES(auth.uid(),CASE WHEN _approve THEN 'deposit_approved' ELSE 'deposit_rejected' END,jsonb_build_object('deposit',d.id,'member',d.user_id,'amount',d.amount,'network',d.network,'reason',trim(_reason))::text);
 RETURN CASE WHEN _approve THEN 'confirmed' ELSE 'rejected' END;
END $$;

CREATE OR REPLACE FUNCTION public.guard_manual_deposit_details() RETURNS trigger
LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF OLD.wallet_network IS NOT NULL THEN
  IF NEW.user_id IS DISTINCT FROM OLD.user_id OR NEW.asset IS DISTINCT FROM OLD.asset OR NEW.amount IS DISTINCT FROM OLD.amount OR NEW.network IS DISTINCT FROM OLD.network OR NEW.wallet_network IS DISTINCT FROM OLD.wallet_network OR NEW.wallet_version IS DISTINCT FROM OLD.wallet_version OR NEW.receiving_address IS DISTINCT FROM OLD.receiving_address THEN RAISE EXCEPTION 'Deposit destination and amount are immutable'; END IF;
  IF OLD.status IN ('pending','confirmed','rejected') AND (NEW.reference IS DISTINCT FROM OLD.reference OR NEW.proof_ref IS DISTINCT FROM OLD.proof_ref) THEN RAISE EXCEPTION 'Submitted evidence is immutable'; END IF;
  IF OLD.status IN ('confirmed','rejected') AND NEW.status IS DISTINCT FROM OLD.status THEN RAISE EXCEPTION 'Reviewed manual deposits are final'; END IF;
 END IF;
 RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS guard_manual_deposit ON public.deposits;
CREATE TRIGGER guard_manual_deposit BEFORE UPDATE ON public.deposits FOR EACH ROW EXECUTE FUNCTION public.guard_manual_deposit_details();

REVOKE ALL ON FUNCTION public.deposit_member_eligible(uuid),public.admin_save_deposit_wallet(text,text,boolean,text,integer),public.create_manual_deposit(text,numeric,integer),public.submit_manual_deposit(uuid,text,text),public.admin_review_deposit(uuid,boolean,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.deposit_member_eligible(uuid),public.admin_save_deposit_wallet(text,text,boolean,text,integer),public.create_manual_deposit(text,numeric,integer),public.submit_manual_deposit(uuid,text,text),public.admin_review_deposit(uuid,boolean,text) TO authenticated;

DROP POLICY IF EXISTS "members upload deposit proof" ON storage.objects;
CREATE POLICY "members upload deposit proof" ON storage.objects FOR INSERT TO authenticated WITH CHECK (
 bucket_id='deposit-proofs' AND (storage.foldername(name))[1]=auth.uid()::text AND public.deposit_member_eligible(auth.uid())
 AND EXISTS(SELECT 1 FROM public.deposits d WHERE d.id::text=(storage.foldername(name))[2] AND d.user_id=auth.uid() AND d.wallet_network IS NOT NULL AND d.status='awaiting_confirmation')
 AND lower(storage.extension(name)) IN ('jpg','png','pdf')
);
DROP POLICY IF EXISTS "owners and admins read deposit proof" ON storage.objects;
CREATE POLICY "owners and admins read deposit proof" ON storage.objects FOR SELECT TO authenticated USING (bucket_id='deposit-proofs' AND ((storage.foldername(name))[1]=auth.uid()::text OR public.has_role(auth.uid(),'admin')));
-- No client update/delete policies: proof cannot be swapped after review.

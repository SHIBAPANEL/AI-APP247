-- Apply after 0011. Safe to rerun.
-- 1) A member deposit record is only created together with its transaction hash and proof.
-- 2) Admin funding is recorded as a completed deposit with a reference.

ALTER TABLE public.deposits ADD COLUMN IF NOT EXISTS source text NOT NULL DEFAULT 'member';
ALTER TABLE public.deposits ADD COLUMN IF NOT EXISTS funded_by uuid;
DO $$ BEGIN
 IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='deposits_source_check') THEN
  ALTER TABLE public.deposits ADD CONSTRAINT deposits_source_check CHECK (source IN ('member','admin'));
 END IF;
END $$;
CREATE UNIQUE INDEX IF NOT EXISTS admin_deposit_reference_unique ON public.deposits(lower(reference)) WHERE source='admin';

-- Proof files can be uploaded before the deposit record exists (path: <user>/<new deposit id>/<file>).
DROP POLICY IF EXISTS "members upload deposit proof" ON storage.objects;
CREATE POLICY "members upload deposit proof" ON storage.objects FOR INSERT TO authenticated WITH CHECK (
 bucket_id='deposit-proofs'
 AND (storage.foldername(name))[1]=auth.uid()::text
 AND (storage.foldername(name))[2] ~ '^[0-9a-f-]{36}$'
 AND NOT EXISTS(SELECT 1 FROM public.deposits d WHERE d.id::text=(storage.foldername(name))[2])
 AND public.deposit_member_eligible(auth.uid())
);

CREATE OR REPLACE FUNCTION public.submit_deposit_with_proof(_id uuid,_network text,_amount numeric,_wallet_version integer,_reference text,_proof_ref text) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE w public.deposit_wallets%rowtype; tx text;
BEGIN
 IF auth.uid() IS NULL OR NOT public.deposit_member_eligible(auth.uid()) THEN RETURN 'not_eligible'; END IF;
 IF _id IS NULL THEN RETURN 'not_found'; END IF;
 IF EXISTS(SELECT 1 FROM public.deposits WHERE id=_id) THEN RETURN 'already_submitted'; END IF;
 IF _amount IS NULL OR _amount<=0 OR _amount>1000000000 OR round(_amount,8)<>_amount THEN RETURN 'invalid_amount'; END IF;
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

CREATE OR REPLACE FUNCTION public.admin_fund_member(_user_id uuid,_amount numeric,_reference text) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE new_id uuid;
BEGIN
 IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Forbidden'; END IF;
 IF _amount IS NULL OR _amount<=0 OR _amount>1000000000 OR round(_amount,8)<>_amount THEN RETURN 'bad_amount'; END IF;
 IF length(trim(coalesce(_reference,'')))<3 OR length(_reference)>200 THEN RETURN 'reference_required'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=_user_id) THEN RETURN 'not_found'; END IF;
 PERFORM pg_advisory_xact_lock(726281);
 INSERT INTO public.deposits(user_id,asset,network,amount,status,reference,source,funded_by,reviewed_by,reviewed_at,submitted_at)
 VALUES(_user_id,'USDT','ADMIN',_amount,'confirmed',trim(_reference),'admin',auth.uid(),auth.uid(),now(),now()) RETURNING id INTO new_id;
 INSERT INTO public.admin_audit(actor_id,action,target) VALUES(auth.uid(),'admin_deposit',jsonb_build_object('deposit',new_id,'member',_user_id,'amount',_amount,'reference',trim(_reference))::text);
 RETURN 'completed';
EXCEPTION WHEN unique_violation THEN RETURN 'duplicate_reference';
END $$;

-- Members can no longer open empty deposit records.
REVOKE ALL ON FUNCTION public.create_manual_deposit(text,numeric,integer) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.submit_deposit_with_proof(uuid,text,numeric,integer,text,text),public.admin_fund_member(uuid,numeric,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.submit_deposit_with_proof(uuid,text,numeric,integer,text,text),public.admin_fund_member(uuid,numeric,text) TO authenticated;

-- Remove previously opened deposits that never received a hash or proof.
DELETE FROM public.deposits WHERE status='awaiting_confirmation' AND proof_ref IS NULL AND reference IS NULL;

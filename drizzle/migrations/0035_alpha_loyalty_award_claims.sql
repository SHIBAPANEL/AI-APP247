-- Qualification-gated, one-time Alpha project loyalty award claims.
CREATE TABLE IF NOT EXISTS public.alpha_loyalty_award_claims (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 alpha_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
 milestone_days integer NOT NULL CHECK (milestone_days IN (90,180,365)),
 qualified_count bigint NOT NULL CHECK (qualified_count >= 100),
 commission_id uuid NOT NULL UNIQUE REFERENCES public.commissions(id) ON DELETE RESTRICT,
 created_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
 created_at timestamptz NOT NULL DEFAULT now(),
 CONSTRAINT alpha_loyalty_award_claims_once UNIQUE(alpha_id,milestone_days)
);
ALTER TABLE public.alpha_loyalty_award_claims ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.alpha_loyalty_award_claims FROM PUBLIC,anon,authenticated;
CREATE OR REPLACE FUNCTION public.admin_alpha_loyalty_claims()
RETURNS TABLE(alpha_id uuid,milestone_days integer,qualified_count bigint,commission_id uuid,commission_status text,amount numeric,asset text,created_at timestamptz)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Forbidden'; END IF;
 RETURN QUERY SELECT c.alpha_id,c.milestone_days,c.qualified_count,c.commission_id,m.status::text,m.amount,m.asset,c.created_at
 FROM public.alpha_loyalty_award_claims c JOIN public.commissions m ON m.id=c.commission_id ORDER BY c.created_at DESC;
END; $$;
REVOKE ALL ON FUNCTION public.admin_alpha_loyalty_claims() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.admin_alpha_loyalty_claims() TO authenticated;
CREATE OR REPLACE FUNCTION public.admin_record_alpha_loyalty_award(_alpha uuid,_milestone_days integer,_asset text,_reason text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE clean_asset text:=upper(trim(coalesce(_asset,''))); clean_reason text:=trim(coalesce(_reason,'')); actual_count bigint; award_amount numeric; commission_ref uuid;
BEGIN
 IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Forbidden'; END IF;
 IF _alpha IS NULL OR NOT public.is_active_alpha(_alpha) THEN RETURN 'active_alpha_required'; END IF;
 award_amount:=CASE _milestone_days WHEN 90 THEN 1000 WHEN 180 THEN 3000 WHEN 365 THEN 10000 ELSE NULL END;
 IF award_amount IS NULL THEN RETURN 'invalid_milestone'; END IF;
 IF clean_asset !~ '^[A-Z0-9]{2,12}$' THEN RETURN 'invalid_asset'; END IF;
 IF length(clean_reason)<10 THEN RETURN 'reason_required'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(_alpha::text,350035));
 IF EXISTS(SELECT 1 FROM public.alpha_loyalty_award_claims WHERE alpha_id=_alpha AND milestone_days=_milestone_days) THEN RETURN 'already_claimed'; END IF;
 SELECT count(DISTINCT s.user_id) INTO actual_count FROM public.positions s
 WHERE s.alpha_referrer_id_at_start=_alpha AND s.status='completed' AND s.started_at IS NOT NULL AND s.matures_at IS NOT NULL
 AND s.matures_at<=now() AND s.matures_at-s.started_at>=make_interval(days=>_milestone_days);
 IF actual_count<100 THEN RETURN 'not_qualified'; END IF;
 INSERT INTO public.commissions(user_id,from_user_id,level,amount,asset,status,category,award_reason)
 VALUES(_alpha,NULL,1,award_amount,clean_asset,'pending','loyalty',left(clean_reason||' [Alpha loyalty milestone: '||_milestone_days||' days; qualified direct stakers: '||actual_count||']',1000))
 RETURNING id INTO commission_ref;
 INSERT INTO public.alpha_loyalty_award_claims(alpha_id,milestone_days,qualified_count,commission_id,created_by)
 VALUES(_alpha,_milestone_days,actual_count,commission_ref,auth.uid());
 INSERT INTO public.admin_audit(actor_id,action,target) VALUES(auth.uid(),'alpha_loyalty_award_claimed',jsonb_build_object(
 'alpha_id',_alpha,'milestone_days',_milestone_days,'qualified_direct_stakers',actual_count,'amount',award_amount,'asset',clean_asset,
 'commission_id',commission_ref,'reason',left(clean_reason,1000),'status','pending','funds_moved',false)::text);
 RETURN 'recorded';
EXCEPTION WHEN unique_violation THEN RETURN 'already_claimed';
END; $$;
REVOKE ALL ON FUNCTION public.admin_record_alpha_loyalty_award(uuid,integer,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.admin_record_alpha_loyalty_award(uuid,integer,text,text) TO authenticated;

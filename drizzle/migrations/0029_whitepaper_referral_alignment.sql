-- Align referral qualification and direct deposit bonuses with BITKERN AI white paper Sections 08–09.
-- Alpha: 10% on the first confirmed direct deposit only.
-- Nano: 5% direct deposit bonus only; no lineage reward.
-- Alpha applicants must use an active Alpha recommendation.

CREATE OR REPLACE FUNCTION public.capture_deposit_commission()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE
 referrer uuid;
 pct numeric;
 captured uuid;
 referrer_is_alpha boolean;
 has_prior_confirmed_deposit boolean;
BEGIN
 PERFORM pg_advisory_xact_lock(726281);
 IF TG_OP='UPDATE' AND EXISTS(SELECT 1 FROM public.deposit_commission_snapshots WHERE deposit_id=NEW.id) THEN
  IF NEW.amount IS DISTINCT FROM OLD.amount OR NEW.asset IS DISTINCT FROM OLD.asset OR NEW.user_id IS DISTINCT FROM OLD.user_id THEN
   RAISE EXCEPTION 'Confirmed deposit details are immutable';
  END IF;
  IF NEW.status NOT IN ('confirmed','completed','approved') THEN
   UPDATE public.deposit_commission_snapshots SET reversed_at=coalesce(reversed_at,now()) WHERE deposit_id=NEW.id;
   UPDATE public.commissions SET status='reversed' WHERE deposit_id=NEW.id;
  END IF;
  RETURN NEW;
 END IF;
 IF NEW.status NOT IN ('confirmed','completed','approved') OR NEW.amount IS NULL OR NEW.amount<=0
    OR NEW.amount::text IN ('NaN','Infinity','-Infinity') THEN RETURN NEW; END IF;

 SELECT p.referred_by INTO referrer FROM public.profiles p
 WHERE p.id=NEW.user_id AND p.status='active' AND public.is_team_member(p.id);
 IF referrer IS NOT NULL AND NOT EXISTS(
   SELECT 1 FROM public.profiles r WHERE r.id=referrer AND r.status='active' AND public.is_team_member(r.id)
 ) THEN referrer:=NULL; END IF;

 referrer_is_alpha:=coalesce(public.is_active_alpha(referrer),false);
 IF referrer IS NULL THEN
  pct:=0;
 ELSIF referrer_is_alpha THEN
  SELECT EXISTS(
   SELECT 1 FROM public.deposits d
   WHERE d.user_id=NEW.user_id AND d.id<>NEW.id
     AND d.status IN ('confirmed','completed','approved')
  ) INTO has_prior_confirmed_deposit;
  pct:=CASE WHEN has_prior_confirmed_deposit THEN 0 ELSE 10 END;
 ELSE
  pct:=5;
 END IF;

 INSERT INTO public.deposit_commission_snapshots(deposit_id,alpha_id,rate,deposit_amount,asset)
 VALUES(NEW.id,referrer,pct,NEW.amount,NEW.asset)
 ON CONFLICT DO NOTHING RETURNING deposit_id INTO captured;
 IF captured IS NOT NULL AND referrer IS NOT NULL AND pct>0 THEN
  INSERT INTO public.commissions(user_id,from_user_id,level,amount,asset,status,deposit_id,rate_snapshot,category)
  VALUES(referrer,NEW.user_id,1,round(NEW.amount*pct/100,8),NEW.asset,'eligible',NEW.id,pct,
    CASE WHEN referrer_is_alpha THEN 'direct_first_deposit' ELSE 'direct_deposit' END)
  ON CONFLICT DO NOTHING;
 END IF;
 RETURN NEW;
END $$;

-- An Alpha console is private: Alpha applicants must be recommended by an existing Alpha.
CREATE OR REPLACE FUNCTION public.request_team(_leader_username text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE leader uuid; applicant_is_alpha boolean;
BEGIN
 PERFORM pg_advisory_xact_lock(726281);
 IF auth.uid() IS NULL OR NOT public.is_team_member(auth.uid()) THEN RETURN 'member_required'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=auth.uid() AND status='active') THEN RETURN 'not_allowed'; END IF;
 IF EXISTS(SELECT 1 FROM public.profiles WHERE id=auth.uid() AND referred_by IS NOT NULL) THEN RETURN 'already_in_team'; END IF;
 applicant_is_alpha:=public.has_role(auth.uid(),'alpha');
 SELECT p.id INTO leader FROM public.profiles p
 WHERE lower(p.username)=lower(trim(coalesce(_leader_username,'')))
   AND p.status='active' AND public.is_team_member(p.id)
   AND NOT public.has_role(p.id,'admin') LIMIT 1;
 IF leader IS NULL THEN RETURN 'leader_not_found'; END IF;
 IF leader=auth.uid() THEN RETURN 'cannot_join_self'; END IF;
 IF applicant_is_alpha AND NOT public.is_active_alpha(leader) THEN RETURN 'alpha_required'; END IF;
 IF EXISTS(SELECT 1 FROM public.team_requests WHERE member_id=auth.uid() AND status='pending') THEN RETURN 'request_pending'; END IF;
 INSERT INTO public.team_requests(member_id,leader_id,direction) VALUES(auth.uid(),leader,'apply');
 RETURN 'requested';
END $$;

-- Alpha leadership qualification must inspect the entire tree, not only five generations.
CREATE OR REPLACE FUNCTION public.referral_tree(_max_depth integer DEFAULT 100)
RETURNS TABLE(member_id uuid,member_name text,code text,depth integer,joined_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT p.id,coalesce(p.display_name,p.username),coalesce(p.username,''),d.depth,coalesce(p.team_joined_at,p.created_at)
 FROM public.team_descendants(auth.uid()) d
 JOIN public.profiles p ON p.id=d.member_id
 WHERE public.is_team_member(p.id)
   AND ((public.has_role(auth.uid(),'alpha') AND d.depth<=greatest(1,least(coalesce(_max_depth,100),100)))
     OR (public.has_role(auth.uid(),'nano') AND d.depth=1))
 ORDER BY d.depth,p.created_at;
$$;
REVOKE ALL ON FUNCTION public.referral_tree(integer) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.referral_tree(integer) TO authenticated;

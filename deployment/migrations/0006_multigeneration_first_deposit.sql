COMMENT ON TABLE public.alpha_commission_rates IS 'DEPRECATED: fixed first-deposit commission replaces individual rates';
ALTER TABLE public.commissions ADD COLUMN IF NOT EXISTS category text NOT NULL DEFAULT 'legacy';
ALTER TABLE public.commissions ADD COLUMN IF NOT EXISTS award_reason text;
CREATE TABLE public.member_first_deposits(user_id uuid PRIMARY KEY REFERENCES public.profiles(id),deposit_id uuid UNIQUE NOT NULL REFERENCES public.deposits(id),recorded_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.member_first_deposits TO authenticated;
GRANT ALL ON public.member_first_deposits TO service_role;
ALTER TABLE public.member_first_deposits ENABLE ROW LEVEL SECURITY;
CREATE POLICY "first deposit owner admin" ON public.member_first_deposits FOR SELECT TO authenticated USING(user_id=auth.uid() OR public.has_role(auth.uid(),'admin'));
INSERT INTO public.member_first_deposits(user_id,deposit_id) SELECT DISTINCT ON(d.user_id) d.user_id,d.id FROM public.deposits d WHERE d.status IN ('confirmed','completed','approved') OR EXISTS(SELECT 1 FROM public.deposit_commission_snapshots s WHERE s.deposit_id=d.id) ORDER BY d.user_id,coalesce(d.reviewed_at,d.created_at),d.id;
CREATE OR REPLACE FUNCTION public.is_team_member(_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT EXISTS(SELECT 1 FROM public.profiles WHERE id=_id) AND (public.has_role(_id,'nano') OR public.has_role(_id,'alpha')) AND NOT public.has_role(_id,'admin'); $$;
REVOKE ALL ON FUNCTION public.is_team_member(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.is_team_member(uuid) TO authenticated;
CREATE OR REPLACE FUNCTION public.team_descendants(_root uuid) RETURNS TABLE(member_id uuid,depth integer) LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ WITH RECURSIVE walk AS (SELECT p.id,1 AS d,ARRAY[_root,p.id] AS path FROM public.profiles p WHERE p.referred_by=_root AND p.id<>_root UNION ALL SELECT p.id,w.d+1,w.path||p.id FROM public.profiles p JOIN walk w ON p.referred_by=w.id WHERE NOT p.id=ANY(w.path)) SELECT id,d FROM walk; $$;
REVOKE ALL ON FUNCTION public.team_descendants(uuid) FROM PUBLIC,anon,authenticated;
CREATE OR REPLACE FUNCTION public.guard_team_edge() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
 IF NEW.referred_by IS DISTINCT FROM OLD.referred_by THEN
 PERFORM pg_advisory_xact_lock(726281);
 IF NEW.referred_by IS NOT NULL THEN
 IF NOT public.is_team_member(NEW.id) OR NOT public.is_active_alpha(NEW.referred_by) OR NEW.id=NEW.referred_by THEN RAISE EXCEPTION 'Only Nano or Alpha users can join active Alpha leaders'; END IF;
 IF EXISTS(SELECT 1 FROM public.team_descendants(NEW.id) WHERE member_id=NEW.referred_by) THEN RAISE EXCEPTION 'Team placement would create a cycle'; END IF; END IF;
 NEW.team_joined_at:=CASE WHEN NEW.referred_by IS NULL THEN NULL ELSE now() END;
 IF auth.uid() IS NOT NULL THEN INSERT INTO public.admin_audit(actor_id,action,target) VALUES(auth.uid(),'team_change',jsonb_build_object('member',NEW.id,'previous_leader',OLD.referred_by,'new_leader',NEW.referred_by)::text); END IF; END IF; RETURN NEW; END $$;
CREATE OR REPLACE FUNCTION public.guard_team_role() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
 PERFORM pg_advisory_xact_lock(726281);
 IF TG_OP IN ('DELETE','UPDATE') THEN IF OLD.role='alpha' AND (TG_OP='DELETE' OR NEW.role<>'alpha' OR NEW.user_id<>OLD.user_id) AND EXISTS(SELECT 1 FROM public.profiles WHERE referred_by=OLD.user_id) THEN RAISE EXCEPTION 'Reassign this Alpha downline before changing their role'; END IF; END IF;
 IF TG_OP IN ('INSERT','UPDATE') AND NEW.role='admin' THEN
 PERFORM set_config('bitkern.allow_referral','on',true); UPDATE public.profiles SET referred_by=NULL WHERE id=NEW.user_id AND referred_by IS NOT NULL; PERFORM set_config('bitkern.allow_referral','',true);
 UPDATE public.team_requests SET status='cancelled',responded_at=now() WHERE member_id=NEW.user_id AND status='pending'; END IF;
 IF TG_OP='DELETE' THEN RETURN OLD; END IF; RETURN NEW; END $$;
CREATE OR REPLACE FUNCTION public.admin_assign_downline(_member uuid,_leader uuid,_reason text) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE previous uuid; BEGIN
 IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Forbidden'; END IF;
 PERFORM pg_advisory_xact_lock(726281);
 IF length(trim(coalesce(_reason,'')))<3 THEN RETURN 'reason_required'; END IF;
 IF NOT public.is_team_member(_member) THEN RETURN 'member_required'; END IF;
 IF NOT public.is_active_alpha(_leader) THEN RETURN 'active_alpha_required'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=_member AND status='active') THEN RETURN 'active_member_required'; END IF;
 IF _member=_leader OR EXISTS(SELECT 1 FROM public.team_descendants(_member) WHERE member_id=_leader) THEN RETURN 'cycle'; END IF;
 SELECT referred_by INTO previous FROM public.profiles WHERE id=_member FOR UPDATE; IF previous=_leader THEN RETURN 'unchanged'; END IF;
 PERFORM set_config('bitkern.allow_referral','on',true); UPDATE public.profiles SET referred_by=_leader WHERE id=_member; PERFORM set_config('bitkern.allow_referral','',true);
 UPDATE public.team_requests SET status='cancelled',responded_at=now() WHERE member_id=_member AND status='pending';
 INSERT INTO public.admin_audit(actor_id,action,target) VALUES(auth.uid(),'admin_team_assignment',jsonb_build_object('member',_member,'previous_leader',previous,'new_leader',_leader,'reason',left(trim(_reason),500))::text); RETURN 'assigned'; END $$;
CREATE OR REPLACE FUNCTION public.admin_set_alpha_rate(_alpha uuid,_rate numeric,_reason text) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Forbidden'; END IF; RETURN 'retired'; END $$;
REVOKE ALL ON FUNCTION public.admin_set_alpha_rate(uuid,numeric,text) FROM authenticated;
CREATE OR REPLACE FUNCTION public.request_team(_leader_username text) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE leader uuid; BEGIN
 PERFORM pg_advisory_xact_lock(726281);
 IF auth.uid() IS NULL OR NOT public.is_team_member(auth.uid()) THEN RETURN 'member_required'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=auth.uid() AND status='active') THEN RETURN 'not_allowed'; END IF;
 IF EXISTS(SELECT 1 FROM public.profiles WHERE id=auth.uid() AND referred_by IS NOT NULL) THEN RETURN 'already_in_team'; END IF;
 SELECT id INTO leader FROM public.profiles WHERE lower(username)=lower(trim(_leader_username)) AND public.is_active_alpha(id);
 IF leader IS NULL THEN RETURN 'leader_not_found'; END IF;
 IF leader=auth.uid() OR EXISTS(SELECT 1 FROM public.team_descendants(auth.uid()) WHERE member_id=leader) THEN RETURN 'cycle'; END IF;
 IF EXISTS(SELECT 1 FROM public.team_requests WHERE member_id=auth.uid() AND status='pending') THEN RETURN 'request_pending'; END IF;
 INSERT INTO public.team_requests(member_id,leader_id,direction) VALUES(auth.uid(),leader,'apply'); RETURN 'requested'; END $$;
CREATE OR REPLACE FUNCTION public.invite_team_member(_member_username text) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE member uuid; BEGIN
 PERFORM pg_advisory_xact_lock(726281);
 IF auth.uid() IS NULL OR NOT public.is_active_alpha(auth.uid()) THEN RETURN 'alpha_required'; END IF;
 SELECT id INTO member FROM public.profiles WHERE lower(username)=lower(trim(_member_username)) AND status='active';
 IF member IS NULL THEN RETURN 'member_not_found'; END IF;
 IF NOT public.is_team_member(member) THEN RETURN 'member_required'; END IF;
 IF member=auth.uid() OR EXISTS(SELECT 1 FROM public.team_descendants(member) WHERE member_id=auth.uid()) THEN RETURN 'cycle'; END IF;
 IF EXISTS(SELECT 1 FROM public.profiles WHERE id=member AND referred_by IS NOT NULL) THEN RETURN 'member_in_team'; END IF;
 IF EXISTS(SELECT 1 FROM public.team_requests WHERE member_id=member AND status='pending') THEN RETURN 'request_pending'; END IF;
 INSERT INTO public.team_requests(member_id,leader_id,direction) VALUES(member,auth.uid(),'invite'); RETURN 'invited'; END $$;
CREATE OR REPLACE FUNCTION public.respond_team_request(_id uuid,_accept boolean) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE req public.team_requests%rowtype; BEGIN
 PERFORM pg_advisory_xact_lock(726281); IF auth.uid() IS NULL THEN RETURN 'not_allowed'; END IF;
 SELECT * INTO req FROM public.team_requests WHERE id=_id AND status='pending' FOR UPDATE; IF req.id IS NULL THEN RETURN 'not_found'; END IF;
 IF (req.direction='apply' AND req.leader_id<>auth.uid()) OR (req.direction='invite' AND req.member_id<>auth.uid()) THEN RETURN 'not_allowed'; END IF;
 IF NOT _accept THEN UPDATE public.team_requests SET status='declined',responded_at=now() WHERE id=_id; RETURN 'declined'; END IF;
 IF NOT public.is_active_alpha(req.leader_id) THEN RETURN 'alpha_required'; END IF;
 IF NOT public.is_team_member(req.member_id) THEN RETURN 'member_required'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=req.member_id AND status='active') THEN RETURN 'not_allowed'; END IF;
 IF req.member_id=req.leader_id OR EXISTS(SELECT 1 FROM public.team_descendants(req.member_id) WHERE member_id=req.leader_id) THEN RETURN 'cycle'; END IF;
 IF EXISTS(SELECT 1 FROM public.profiles WHERE id=req.member_id AND referred_by IS NOT NULL) THEN RETURN 'already_in_team'; END IF;
 PERFORM set_config('bitkern.allow_referral','on',true); UPDATE public.profiles SET referred_by=req.leader_id WHERE id=req.member_id; PERFORM set_config('bitkern.allow_referral','',true);
 UPDATE public.team_requests SET status=CASE WHEN id=_id THEN 'accepted' ELSE 'cancelled' END,responded_at=now() WHERE member_id=req.member_id AND status='pending'; RETURN 'accepted'; END $$;
CREATE OR REPLACE FUNCTION public.referral_tree(_max_depth integer DEFAULT 5) RETURNS TABLE(member_id uuid,member_name text,code text,depth integer,joined_at timestamptz) LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT p.id,coalesce(p.display_name,p.username),coalesce(p.username,''),d.depth,coalesce(p.team_joined_at,p.created_at) FROM public.team_descendants(auth.uid()) d JOIN public.profiles p ON p.id=d.member_id WHERE public.has_role(auth.uid(),'alpha') AND public.is_team_member(p.id) AND d.depth<=greatest(1,least(coalesce(_max_depth,5),100)) ORDER BY d.depth,p.created_at; $$;
CREATE OR REPLACE FUNCTION public.referral_summary() RETURNS TABLE(direct_count bigint,total_count bigint) LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT count(*) FILTER(WHERE d.depth=1),count(*) FROM public.team_descendants(auth.uid()) d WHERE public.has_role(auth.uid(),'alpha') AND public.is_team_member(d.member_id); $$;
CREATE OR REPLACE FUNCTION public.leadership_workspace() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$ DECLARE result jsonb; BEGIN
 IF auth.uid() IS NULL OR (NOT public.has_role(auth.uid(),'alpha') AND NOT public.has_role(auth.uid(),'admin')) THEN RAISE EXCEPTION 'Forbidden'; END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',p.id,'name',coalesce(p.display_name,p.username),'username',p.username,'role',CASE WHEN public.has_role(p.id,'alpha') THEN 'alpha' ELSE 'nano' END,'leaderId',p.referred_by,'joinedAt',coalesce(p.team_joined_at,p.created_at),'status',p.status,'activeStaker',p.status='active' AND EXISTS(SELECT 1 FROM public.positions s WHERE s.user_id=p.id AND s.status IN ('active','locked')))), '[]'::jsonb) INTO result FROM public.profiles p WHERE public.is_team_member(p.id) AND (public.has_role(auth.uid(),'admin') OR p.id=auth.uid() OR EXISTS(SELECT 1 FROM public.team_descendants(auth.uid()) d WHERE d.member_id=p.id)); RETURN result; END $$;
CREATE OR REPLACE FUNCTION public.capture_deposit_commission() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE leader uuid; captured uuid; first_id uuid; BEGIN
 PERFORM pg_advisory_xact_lock(726281);
 IF TG_OP='UPDATE' AND EXISTS(SELECT 1 FROM public.deposit_commission_snapshots WHERE deposit_id=NEW.id) THEN
 IF NEW.amount IS DISTINCT FROM OLD.amount OR NEW.asset IS DISTINCT FROM OLD.asset OR NEW.user_id IS DISTINCT FROM OLD.user_id THEN RAISE EXCEPTION 'Confirmed deposit details are immutable'; END IF;
 IF NEW.status NOT IN ('confirmed','completed','approved') THEN UPDATE public.deposit_commission_snapshots SET reversed_at=coalesce(reversed_at,now()) WHERE deposit_id=NEW.id; UPDATE public.commissions SET status='reversed' WHERE deposit_id=NEW.id; END IF; RETURN NEW; END IF;
 IF NEW.status NOT IN ('confirmed','completed','approved') OR NEW.amount IS NULL OR NEW.amount<=0 OR NEW.amount::text IN ('NaN','Infinity','-Infinity') THEN RETURN NEW; END IF;
 INSERT INTO public.member_first_deposits(user_id,deposit_id) VALUES(NEW.user_id,NEW.id) ON CONFLICT(user_id) DO NOTHING RETURNING deposit_id INTO first_id;
 SELECT referred_by INTO leader FROM public.profiles WHERE id=NEW.user_id AND public.is_team_member(id) AND status='active'; IF NOT coalesce(public.is_active_alpha(leader),false) THEN leader:=NULL; END IF;
 INSERT INTO public.deposit_commission_snapshots(deposit_id,alpha_id,rate,deposit_amount,asset) VALUES(NEW.id,leader,CASE WHEN first_id IS NOT NULL AND leader IS NOT NULL THEN 10 ELSE 0 END,NEW.amount,NEW.asset) ON CONFLICT DO NOTHING RETURNING deposit_id INTO captured;
 IF captured IS NOT NULL AND first_id IS NOT NULL AND leader IS NOT NULL THEN INSERT INTO public.commissions(user_id,from_user_id,level,amount,asset,status,deposit_id,rate_snapshot,category) VALUES(leader,NEW.user_id,1,round(NEW.amount*0.10,8),NEW.asset,'eligible',NEW.id,10,'direct_first_deposit'); END IF; RETURN NEW; END $$;
CREATE OR REPLACE FUNCTION public.admin_reviewed_award(_alpha uuid,_category text,_amount numeric,_asset text,_reason text) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
 IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Forbidden'; END IF;
 IF NOT public.is_active_alpha(_alpha) THEN RETURN 'active_alpha_required'; END IF;
 IF _category IS NULL OR _category NOT IN ('marketing','qualitative') THEN RETURN 'bad_category'; END IF;
 IF _amount IS NULL OR _amount<=0 OR _amount::text IN ('NaN','Infinity','-Infinity') THEN RETURN 'bad_amount'; END IF;
 IF coalesce(_asset,'') !~ '^[A-Z0-9]{2,20}$' THEN RETURN 'bad_asset'; END IF;
 IF length(trim(coalesce(_reason,'')))<10 THEN RETURN 'reason_required'; END IF;
 INSERT INTO public.commissions(user_id,level,amount,asset,status,category,award_reason) VALUES(_alpha,1,_amount,_asset,'pending',_category,left(trim(_reason),1000));
 INSERT INTO public.admin_audit(actor_id,action,target) VALUES(auth.uid(),'reviewed_award',jsonb_build_object('alpha',_alpha,'category',_category,'amount',_amount,'asset',_asset,'reason',left(trim(_reason),1000))::text); RETURN 'recorded'; END $$;
REVOKE ALL ON FUNCTION public.admin_reviewed_award(uuid,text,numeric,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.admin_reviewed_award(uuid,text,numeric,text,text) TO authenticated;
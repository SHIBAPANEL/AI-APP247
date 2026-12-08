ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS team_joined_at timestamptz;
CREATE TABLE public.alpha_commission_rates (alpha_id uuid PRIMARY KEY REFERENCES public.profiles(id), rate numeric NOT NULL DEFAULT 0 CHECK (rate >= 0 AND rate <= 100), updated_at timestamptz NOT NULL DEFAULT now(), updated_by uuid);
GRANT SELECT ON public.alpha_commission_rates TO authenticated;
GRANT ALL ON public.alpha_commission_rates TO service_role;
ALTER TABLE public.alpha_commission_rates ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own rate or admin" ON public.alpha_commission_rates FOR SELECT TO authenticated USING (alpha_id=auth.uid() OR public.has_role(auth.uid(),'admin'));
ALTER TABLE public.commissions ADD COLUMN IF NOT EXISTS deposit_id uuid REFERENCES public.deposits(id);
ALTER TABLE public.commissions ADD COLUMN IF NOT EXISTS rate_snapshot numeric;
CREATE UNIQUE INDEX IF NOT EXISTS one_commission_per_deposit ON public.commissions(deposit_id) WHERE deposit_id IS NOT NULL;
CREATE TABLE public.deposit_commission_snapshots (deposit_id uuid PRIMARY KEY REFERENCES public.deposits(id), alpha_id uuid REFERENCES public.profiles(id), rate numeric NOT NULL DEFAULT 0, deposit_amount numeric NOT NULL, asset text NOT NULL, confirmed_at timestamptz NOT NULL DEFAULT now(), reversed_at timestamptz);
GRANT SELECT ON public.deposit_commission_snapshots TO authenticated;
GRANT ALL ON public.deposit_commission_snapshots TO service_role;
ALTER TABLE public.deposit_commission_snapshots ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admin snapshot reads" ON public.deposit_commission_snapshots FOR SELECT TO authenticated USING (public.has_role(auth.uid(),'admin'));
CREATE OR REPLACE FUNCTION public.is_nano_member(_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT public.has_role(_id,'nano') AND NOT public.has_role(_id,'alpha') AND NOT public.has_role(_id,'admin'); $$;
CREATE OR REPLACE FUNCTION public.is_active_alpha(_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT EXISTS(SELECT 1 FROM public.profiles WHERE id=_id AND status='active') AND public.has_role(_id,'alpha') AND NOT public.has_role(_id,'admin'); $$;
CREATE OR REPLACE FUNCTION public.guard_team_edge() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NEW.referred_by IS DISTINCT FROM OLD.referred_by THEN
  IF NEW.referred_by IS NOT NULL AND (NOT public.is_nano_member(NEW.id) OR NOT public.is_active_alpha(NEW.referred_by) OR NEW.id=NEW.referred_by) THEN RAISE EXCEPTION 'Only Nano users can join active Alpha leaders'; END IF;
  NEW.team_joined_at:=CASE WHEN NEW.referred_by IS NULL THEN NULL ELSE now() END;
  IF auth.uid() IS NOT NULL THEN INSERT INTO public.admin_audit(actor_id,action,target) VALUES(auth.uid(),'team_change',jsonb_build_object('member',NEW.id,'previous_leader',OLD.referred_by,'new_leader',NEW.referred_by)::text); END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER enforce_team_edge BEFORE UPDATE OF referred_by ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.guard_team_edge();
CREATE OR REPLACE FUNCTION public.guard_team_role() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 PERFORM pg_advisory_xact_lock(726281);
 IF TG_OP='DELETE' AND OLD.role='alpha' AND EXISTS(SELECT 1 FROM public.profiles WHERE referred_by=OLD.user_id) THEN RAISE EXCEPTION 'Reassign this Alpha downline before changing their role'; END IF;
 IF TG_OP='INSERT' AND NEW.role IN ('alpha','admin') THEN
  PERFORM set_config('bitkern.allow_referral','on',true);
  UPDATE public.profiles SET referred_by=NULL WHERE id=NEW.user_id AND referred_by IS NOT NULL;
  PERFORM set_config('bitkern.allow_referral','',true);
  UPDATE public.team_requests SET status='cancelled',responded_at=now() WHERE member_id=NEW.user_id AND status='pending';
 END IF;
 IF TG_OP='DELETE' THEN RETURN OLD; END IF; RETURN NEW;
END $$;
CREATE TRIGGER enforce_team_role BEFORE INSERT OR DELETE ON public.user_roles FOR EACH ROW EXECUTE FUNCTION public.guard_team_role();
CREATE OR REPLACE FUNCTION public.admin_assign_downline(_member uuid,_leader uuid,_reason text) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE previous uuid;
BEGIN
 IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Forbidden'; END IF;
 PERFORM pg_advisory_xact_lock(726281);
 IF length(trim(coalesce(_reason,'')))<3 THEN RETURN 'reason_required'; END IF;
 IF NOT public.is_nano_member(_member) THEN RETURN 'nano_required'; END IF;
 IF NOT public.is_active_alpha(_leader) THEN RETURN 'active_alpha_required'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=_member AND status='active') THEN RETURN 'active_nano_required'; END IF;
 SELECT referred_by INTO previous FROM public.profiles WHERE id=_member FOR UPDATE;
 IF previous=_leader THEN RETURN 'unchanged'; END IF;
 PERFORM set_config('bitkern.allow_referral','on',true);
 UPDATE public.profiles SET referred_by=_leader WHERE id=_member;
 PERFORM set_config('bitkern.allow_referral','',true);
 UPDATE public.team_requests SET status='cancelled',responded_at=now() WHERE member_id=_member AND status='pending';
 INSERT INTO public.admin_audit(actor_id,action,target) VALUES(auth.uid(),'admin_team_assignment',jsonb_build_object('member',_member,'previous_leader',previous,'new_leader',_leader,'reason',left(trim(_reason),500))::text);
 RETURN 'assigned';
END $$;
CREATE OR REPLACE FUNCTION public.admin_set_alpha_rate(_alpha uuid,_rate numeric,_reason text) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE previous numeric;
BEGIN
 IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Forbidden'; END IF;
 PERFORM pg_advisory_xact_lock(726281);
 IF NOT public.is_active_alpha(_alpha) THEN RETURN 'active_alpha_required'; END IF;
 IF _rate IS NULL OR _rate::text IN ('NaN','Infinity','-Infinity') OR _rate<0 OR _rate>100 THEN RETURN 'bad_rate'; END IF;
 IF length(trim(coalesce(_reason,'')))<3 THEN RETURN 'reason_required'; END IF;
 SELECT rate INTO previous FROM public.alpha_commission_rates WHERE alpha_id=_alpha;
 INSERT INTO public.alpha_commission_rates(alpha_id,rate,updated_by) VALUES(_alpha,_rate,auth.uid()) ON CONFLICT(alpha_id) DO UPDATE SET rate=excluded.rate,updated_at=now(),updated_by=auth.uid();
 INSERT INTO public.admin_audit(actor_id,action,target) VALUES(auth.uid(),'alpha_commission_rate',jsonb_build_object('alpha',_alpha,'previous_rate',previous,'rate',_rate,'reason',left(trim(_reason),500))::text);
 RETURN 'saved';
END $$;
CREATE OR REPLACE FUNCTION public.request_team(_leader_username text) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE leader uuid;
BEGIN
 PERFORM pg_advisory_xact_lock(726281);
 IF auth.uid() IS NULL OR NOT public.is_nano_member(auth.uid()) THEN RETURN 'nano_required'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=auth.uid() AND status='active') THEN RETURN 'not_allowed'; END IF;
 IF EXISTS(SELECT 1 FROM public.profiles WHERE id=auth.uid() AND referred_by IS NOT NULL) THEN RETURN 'already_in_team'; END IF;
 SELECT id INTO leader FROM public.profiles WHERE lower(username)=lower(trim(_leader_username)) AND public.is_active_alpha(id);
 IF leader IS NULL THEN RETURN 'leader_not_found'; END IF;
 IF EXISTS(SELECT 1 FROM public.team_requests WHERE member_id=auth.uid() AND status='pending') THEN RETURN 'request_pending'; END IF;
 INSERT INTO public.team_requests(member_id,leader_id,direction) VALUES(auth.uid(),leader,'apply'); RETURN 'requested';
END $$;
CREATE OR REPLACE FUNCTION public.invite_team_member(_member_username text) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE member uuid;
BEGIN
 PERFORM pg_advisory_xact_lock(726281);
 IF auth.uid() IS NULL OR NOT public.is_active_alpha(auth.uid()) THEN RETURN 'alpha_required'; END IF;
 SELECT id INTO member FROM public.profiles WHERE lower(username)=lower(trim(_member_username)) AND status='active';
 IF member IS NULL THEN RETURN 'member_not_found'; END IF;
 IF NOT public.is_nano_member(member) THEN RETURN 'nano_required'; END IF;
 IF EXISTS(SELECT 1 FROM public.profiles WHERE id=member AND referred_by IS NOT NULL) THEN RETURN 'member_in_team'; END IF;
 IF EXISTS(SELECT 1 FROM public.team_requests WHERE member_id=member AND status='pending') THEN RETURN 'request_pending'; END IF;
 INSERT INTO public.team_requests(member_id,leader_id,direction) VALUES(member,auth.uid(),'invite'); RETURN 'invited';
END $$;
CREATE OR REPLACE FUNCTION public.respond_team_request(_id uuid,_accept boolean) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE req public.team_requests%rowtype;
BEGIN
 PERFORM pg_advisory_xact_lock(726281);
 IF auth.uid() IS NULL THEN RETURN 'not_allowed'; END IF;
 SELECT * INTO req FROM public.team_requests WHERE id=_id AND status='pending' FOR UPDATE;
 IF req.id IS NULL THEN RETURN 'not_found'; END IF;
 IF (req.direction='apply' AND req.leader_id<>auth.uid()) OR (req.direction='invite' AND req.member_id<>auth.uid()) THEN RETURN 'not_allowed'; END IF;
 IF NOT _accept THEN UPDATE public.team_requests SET status='declined',responded_at=now() WHERE id=_id; RETURN 'declined'; END IF;
 IF NOT public.is_active_alpha(req.leader_id) THEN RETURN 'alpha_required'; END IF;
 IF NOT public.is_nano_member(req.member_id) THEN RETURN 'nano_required'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=req.member_id AND status='active') THEN RETURN 'not_allowed'; END IF;
 IF EXISTS(SELECT 1 FROM public.profiles WHERE id=req.member_id AND referred_by IS NOT NULL) THEN RETURN 'already_in_team'; END IF;
 PERFORM set_config('bitkern.allow_referral','on',true);
 UPDATE public.profiles SET referred_by=req.leader_id WHERE id=req.member_id;
 PERFORM set_config('bitkern.allow_referral','',true);
 UPDATE public.team_requests SET status=CASE WHEN id=_id THEN 'accepted' ELSE 'cancelled' END,responded_at=now() WHERE member_id=req.member_id AND status='pending';
 RETURN 'accepted';
END $$;
CREATE OR REPLACE FUNCTION public.referral_tree(_max_depth integer DEFAULT 5) RETURNS TABLE(member_id uuid,member_name text,code text,depth integer,joined_at timestamptz) LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT p.id,coalesce(p.display_name,p.username),coalesce(p.username,''),1,coalesce(p.team_joined_at,p.created_at) FROM public.profiles p WHERE p.referred_by=auth.uid() AND public.has_role(auth.uid(),'alpha') AND public.is_nano_member(p.id) ORDER BY p.created_at;
$$;
CREATE OR REPLACE FUNCTION public.referral_summary() RETURNS TABLE(direct_count bigint,total_count bigint) LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT count(*),count(*) FROM public.referral_tree(1); $$;
CREATE OR REPLACE FUNCTION public.leadership_workspace() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE result jsonb;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Forbidden'; END IF;
 IF NOT public.has_role(auth.uid(),'alpha') AND NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Forbidden'; END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',p.id,'name',coalesce(p.display_name,p.username),'username',p.username,'role',CASE WHEN public.has_role(p.id,'alpha') THEN 'alpha' ELSE 'nano' END,'leaderId',p.referred_by,'joinedAt',coalesce(p.team_joined_at,p.created_at),'status',p.status,'rate',r.rate,'activeStaker',EXISTS(SELECT 1 FROM public.positions s WHERE s.user_id=p.id AND s.status IN ('active','locked')))), '[]'::jsonb) INTO result
 FROM public.profiles p LEFT JOIN public.alpha_commission_rates r ON r.alpha_id=p.id
 WHERE NOT public.has_role(p.id,'admin') AND (public.has_role(p.id,'alpha') OR public.is_nano_member(p.id)) AND (public.has_role(auth.uid(),'admin') OR p.id=auth.uid() OR (p.referred_by=auth.uid() AND public.is_nano_member(p.id)));
 RETURN result;
END $$;
CREATE OR REPLACE FUNCTION public.capture_deposit_commission() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE leader uuid; pct numeric; captured uuid;
BEGIN
 PERFORM pg_advisory_xact_lock(726281);
 IF TG_OP='UPDATE' AND EXISTS(SELECT 1 FROM public.deposit_commission_snapshots WHERE deposit_id=NEW.id) THEN
  IF NEW.amount IS DISTINCT FROM OLD.amount OR NEW.asset IS DISTINCT FROM OLD.asset OR NEW.user_id IS DISTINCT FROM OLD.user_id THEN RAISE EXCEPTION 'Confirmed deposit details are immutable'; END IF;
  IF NEW.status NOT IN ('confirmed','completed','approved') THEN
   UPDATE public.deposit_commission_snapshots SET reversed_at=coalesce(reversed_at,now()) WHERE deposit_id=NEW.id;
   UPDATE public.commissions SET status='reversed' WHERE deposit_id=NEW.id;
  END IF;
  RETURN NEW;
 END IF;
 IF NEW.status NOT IN ('confirmed','completed','approved') OR NEW.amount<=0 THEN RETURN NEW; END IF;
 SELECT referred_by INTO leader FROM public.profiles WHERE id=NEW.user_id AND public.is_nano_member(id);
 IF NOT coalesce(public.is_active_alpha(leader),false) THEN leader:=NULL; END IF;
 SELECT rate INTO pct FROM public.alpha_commission_rates WHERE alpha_id=leader;
 pct:=coalesce(pct,0);
 INSERT INTO public.deposit_commission_snapshots(deposit_id,alpha_id,rate,deposit_amount,asset) VALUES(NEW.id,leader,pct,NEW.amount,NEW.asset) ON CONFLICT DO NOTHING RETURNING deposit_id INTO captured;
 IF captured IS NOT NULL AND leader IS NOT NULL AND pct>0 THEN
  INSERT INTO public.commissions(user_id,from_user_id,level,amount,asset,status,deposit_id,rate_snapshot) VALUES(leader,NEW.user_id,1,round(NEW.amount*pct/100,8),NEW.asset,'eligible',NEW.id,pct) ON CONFLICT DO NOTHING;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER deposit_commission_capture AFTER INSERT OR UPDATE ON public.deposits FOR EACH ROW EXECUTE FUNCTION public.capture_deposit_commission();
REVOKE ALL ON FUNCTION public.admin_assign_downline(uuid,uuid,text), public.admin_set_alpha_rate(uuid,numeric,text), public.leadership_workspace(), public.request_team(text), public.invite_team_member(text), public.respond_team_request(uuid,boolean), public.referral_tree(integer), public.referral_summary(), public.is_nano_member(uuid), public.is_active_alpha(uuid), public.guard_team_edge(), public.guard_team_role(), public.capture_deposit_commission() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_assign_downline(uuid,uuid,text), public.admin_set_alpha_rate(uuid,numeric,text), public.leadership_workspace(), public.request_team(text), public.invite_team_member(text), public.respond_team_request(uuid,boolean), public.referral_tree(integer), public.referral_summary() TO authenticated;
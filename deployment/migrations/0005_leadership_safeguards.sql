CREATE OR REPLACE FUNCTION public.guard_team_role() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 PERFORM pg_advisory_xact_lock(726281);
 IF TG_OP IN ('DELETE','UPDATE') THEN
  IF OLD.role='alpha' AND (TG_OP='DELETE' OR NEW.role<>'alpha' OR NEW.user_id<>OLD.user_id) AND EXISTS(SELECT 1 FROM public.profiles WHERE referred_by=OLD.user_id) THEN RAISE EXCEPTION 'Reassign this Alpha downline before changing their role'; END IF;
 END IF;
 IF TG_OP IN ('INSERT','UPDATE') THEN
  IF NEW.role IN ('alpha','admin') THEN
   PERFORM set_config('bitkern.allow_referral','on',true);
   UPDATE public.profiles SET referred_by=NULL WHERE id=NEW.user_id AND referred_by IS NOT NULL;
   PERFORM set_config('bitkern.allow_referral','',true);
   UPDATE public.team_requests SET status='cancelled',responded_at=now() WHERE member_id=NEW.user_id AND status='pending';
  END IF;
 END IF;
 IF TG_OP='DELETE' THEN RETURN OLD; END IF; RETURN NEW;
END $$;
CREATE TRIGGER enforce_team_role_update BEFORE UPDATE ON public.user_roles FOR EACH ROW EXECUTE FUNCTION public.guard_team_role();
CREATE OR REPLACE FUNCTION public.guard_confirmed_deposit_delete() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF EXISTS(SELECT 1 FROM public.deposit_commission_snapshots WHERE deposit_id=OLD.id) THEN RAISE EXCEPTION 'Reverse confirmed deposits instead of deleting them'; END IF;
 RETURN OLD;
END $$;
CREATE TRIGGER preserve_confirmed_deposit BEFORE DELETE ON public.deposits FOR EACH ROW EXECUTE FUNCTION public.guard_confirmed_deposit_delete();
REVOKE ALL ON FUNCTION public.guard_confirmed_deposit_delete() FROM PUBLIC,anon,authenticated;
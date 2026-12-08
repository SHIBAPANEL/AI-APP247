-- Any active Nano or Alpha can receive and approve direct-downline applications.
CREATE OR REPLACE FUNCTION public.request_team(_leader_username text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE leader uuid;
BEGIN
 PERFORM pg_advisory_xact_lock(726281);
 IF auth.uid() IS NULL OR NOT public.is_team_member(auth.uid()) THEN RETURN 'member_required'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=auth.uid() AND status='active') THEN RETURN 'not_allowed'; END IF;
 IF EXISTS(SELECT 1 FROM public.profiles WHERE id=auth.uid() AND referred_by IS NOT NULL) THEN RETURN 'already_in_team'; END IF;
 SELECT p.id INTO leader FROM public.profiles p WHERE lower(p.username)=lower(trim(coalesce(_leader_username,''))) AND p.status='active' AND public.is_team_member(p.id) AND NOT public.has_role(p.id,'admin') LIMIT 1;
 IF leader IS NULL THEN RETURN 'leader_not_found'; END IF;
 IF leader=auth.uid() THEN RETURN 'cannot_join_self'; END IF;
 IF EXISTS(SELECT 1 FROM public.team_requests WHERE member_id=auth.uid() AND status='pending') THEN RETURN 'request_pending'; END IF;
 INSERT INTO public.team_requests(member_id,leader_id,direction) VALUES(auth.uid(),leader,'apply');
 RETURN 'requested';
END $$;

CREATE OR REPLACE FUNCTION public.respond_team_request(_id uuid,_accept boolean)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE req public.team_requests%rowtype;
BEGIN
 PERFORM pg_advisory_xact_lock(726281);
 IF auth.uid() IS NULL THEN RETURN 'not_allowed'; END IF;
 SELECT * INTO req FROM public.team_requests WHERE id=_id AND status='pending' FOR UPDATE;
 IF req.id IS NULL THEN RETURN 'not_found'; END IF;
 IF (req.direction='apply' AND req.leader_id<>auth.uid()) OR (req.direction='invite' AND req.member_id<>auth.uid()) THEN RETURN 'not_allowed'; END IF;
 IF NOT _accept THEN UPDATE public.team_requests SET status='declined',responded_at=now() WHERE id=_id; RETURN 'declined'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=req.leader_id AND status='active' AND public.is_team_member(id) AND NOT public.has_role(id,'admin')) THEN RETURN 'leader_not_found'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=req.member_id AND status='active' AND public.is_team_member(id)) THEN RETURN 'member_required'; END IF;
 IF EXISTS(SELECT 1 FROM public.profiles WHERE id=req.member_id AND referred_by IS NOT NULL) THEN UPDATE public.team_requests SET status='cancelled',responded_at=now() WHERE id=_id; RETURN 'already_in_team'; END IF;
 IF EXISTS(SELECT 1 FROM public.team_descendants(req.member_id) WHERE member_id=req.leader_id) THEN RETURN 'cycle'; END IF;
 PERFORM set_config('bitkern.allow_referral','on',true);
 UPDATE public.profiles SET referred_by=req.leader_id WHERE id=req.member_id;
 PERFORM set_config('bitkern.allow_referral','',true);
 UPDATE public.team_requests SET status=CASE WHEN id=_id THEN 'accepted' ELSE 'cancelled' END,responded_at=now() WHERE member_id=req.member_id AND status='pending';
 RETURN 'accepted';
END $$;

CREATE OR REPLACE FUNCTION public.queue_team_request_email()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE actor public.profiles%rowtype; recipient uuid; kind text;
BEGIN
 IF TG_OP='INSERT' THEN
  IF NEW.direction='apply' THEN recipient:=NEW.leader_id; kind:='team_application_received'; SELECT * INTO actor FROM public.profiles WHERE id=NEW.member_id;
  ELSE recipient:=NEW.member_id; kind:='team_invitation_received'; SELECT * INTO actor FROM public.profiles WHERE id=NEW.leader_id; END IF;
  PERFORM public.enqueue_email_notification(recipient,kind,jsonb_build_object('request_id',NEW.id,'other_name',coalesce(actor.display_name,actor.username,'Member'),'other_username',coalesce(actor.username,'')),kind||':'||NEW.id::text);
 ELSIF NEW.status IS DISTINCT FROM OLD.status AND NEW.status IN ('accepted','declined') THEN
  IF NEW.direction='apply' THEN recipient:=NEW.member_id; SELECT * INTO actor FROM public.profiles WHERE id=NEW.leader_id; kind:=CASE WHEN NEW.status='accepted' THEN 'team_application_accepted' ELSE 'team_application_declined' END;
  ELSE
   IF NEW.status<>'accepted' THEN RETURN NEW; END IF;
   recipient:=NEW.leader_id; SELECT * INTO actor FROM public.profiles WHERE id=NEW.member_id; kind:='team_invitation_accepted';
  END IF;
  PERFORM public.enqueue_email_notification(recipient,kind,jsonb_build_object('request_id',NEW.id,'other_name',coalesce(actor.display_name,actor.username,'Member'),'other_username',coalesce(actor.username,'')),kind||':'||NEW.id::text);
 END IF;
 RETURN NEW;
END $$;

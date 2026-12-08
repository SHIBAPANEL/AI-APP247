-- Transactional email outbox. Email is sent only by the authenticated server worker.
CREATE TABLE IF NOT EXISTS public.email_notification_outbox (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  event_type text NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  dedupe_key text NOT NULL UNIQUE,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','sending','sent','failed')),
  attempts integer NOT NULL DEFAULT 0,
  next_attempt_at timestamptz NOT NULL DEFAULT now(),
  locked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  sent_at timestamptz,
  last_error text
);
CREATE INDEX IF NOT EXISTS email_notification_outbox_pending_idx ON public.email_notification_outbox(next_attempt_at,created_at) WHERE status IN ('pending','sending');
REVOKE ALL ON public.email_notification_outbox FROM PUBLIC,anon,authenticated;
GRANT ALL ON public.email_notification_outbox TO service_role;
ALTER TABLE public.email_notification_outbox ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.enqueue_email_notification(_recipient uuid,_event_type text,_payload jsonb,_dedupe_key text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF _recipient IS NULL OR coalesce(trim(_event_type),'')='' OR coalesce(trim(_dedupe_key),'')='' THEN RETURN; END IF;
 INSERT INTO public.email_notification_outbox(recipient_user_id,event_type,payload,dedupe_key)
 VALUES(_recipient,_event_type,coalesce(_payload,'{}'::jsonb),_dedupe_key) ON CONFLICT(dedupe_key) DO NOTHING;
END $$;
REVOKE ALL ON FUNCTION public.enqueue_email_notification(uuid,text,jsonb,text) FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION public.queue_team_request_email() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE actor public.profiles%rowtype; recipient uuid; kind text;
BEGIN
 IF TG_OP='INSERT' THEN
  IF NEW.direction='apply' THEN recipient:=NEW.leader_id; kind:='team_application_received'; SELECT * INTO actor FROM public.profiles WHERE id=NEW.member_id;
  ELSE recipient:=NEW.member_id; kind:='team_invitation_received'; SELECT * INTO actor FROM public.profiles WHERE id=NEW.leader_id; END IF;
  PERFORM public.enqueue_email_notification(recipient,kind,jsonb_build_object('request_id',NEW.id,'other_name',coalesce(actor.display_name,actor.username,'Member'),'other_username',coalesce(actor.username,'')),kind||':'||NEW.id::text);
 ELSIF NEW.status='accepted' AND OLD.status IS DISTINCT FROM NEW.status THEN
  IF NEW.direction='apply' THEN recipient:=NEW.member_id; SELECT * INTO actor FROM public.profiles WHERE id=NEW.leader_id; kind:='team_application_accepted';
  ELSE recipient:=NEW.leader_id; SELECT * INTO actor FROM public.profiles WHERE id=NEW.member_id; kind:='team_invitation_accepted'; END IF;
  PERFORM public.enqueue_email_notification(recipient,kind,jsonb_build_object('request_id',NEW.id,'other_name',coalesce(actor.display_name,actor.username,'Member'),'other_username',coalesce(actor.username,'')),kind||':'||NEW.id::text);
 END IF;
 RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS team_request_email_outbox ON public.team_requests;
CREATE TRIGGER team_request_email_outbox AFTER INSERT OR UPDATE OF status ON public.team_requests FOR EACH ROW EXECUTE FUNCTION public.queue_team_request_email();

CREATE OR REPLACE FUNCTION public.queue_stake_activated_email() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NEW.daily_rate_snapshot IS NOT NULL AND NEW.status IN ('active','locked') THEN
  PERFORM public.enqueue_email_notification(NEW.user_id,'stake_activated',jsonb_build_object('position_id',NEW.id,'plan_name',NEW.plan_name,'amount',NEW.amount,'asset',NEW.asset,'mode',NEW.mode,'lock_days',NEW.lock_days,'matures_at',NEW.matures_at),'stake_activated:'||NEW.id::text);
 END IF;
 RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS position_activated_email_outbox ON public.positions;
CREATE TRIGGER position_activated_email_outbox AFTER INSERT ON public.positions FOR EACH ROW EXECUTE FUNCTION public.queue_stake_activated_email();

CREATE OR REPLACE FUNCTION public.enqueue_scheduled_email_notifications() RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE report_start timestamptz; report_end timestamptz; item record; queued_reports integer:=0; queued_expiry integer:=0; reminder text; utc_today date;
BEGIN
 utc_today:=(now() AT TIME ZONE 'UTC')::date;
 report_end:=utc_today::timestamp AT TIME ZONE 'UTC'; report_start:=report_end-interval '1 day';
 FOR item IN
  SELECT c.user_id,c.asset,round(sum(c.amount),8) AS total_earned,count(*)::integer AS transactions
  FROM public.commissions c WHERE c.created_at>=report_start AND c.created_at<report_end AND c.status IN ('eligible','paid')
  GROUP BY c.user_id,c.asset HAVING sum(c.amount)>0
 LOOP
  PERFORM public.enqueue_email_notification(item.user_id,'daily_earn_report',jsonb_build_object('report_date',(report_start AT TIME ZONE 'UTC')::date::text,'total_earned',item.total_earned,'asset',item.asset,'transactions',item.transactions),
   'daily_earn_report:'||item.user_id::text||':'||(report_start AT TIME ZONE 'UTC')::date::text||':'||item.asset);
  queued_reports:=queued_reports+1;
 END LOOP;
 FOR item IN
  SELECT s.id AS period_id,s.user_id,s.position_id,s.ends_at,p.plan_name,p.status AS position_status,
   CASE WHEN (s.ends_at AT TIME ZONE 'UTC')::date=utc_today+3 THEN '3_day'
        WHEN (s.ends_at AT TIME ZONE 'UTC')::date=utc_today+1 THEN '1_day'
        WHEN s.ends_at<=now() THEN 'expired' END AS reminder_type
  FROM public.bot_subscription_periods s JOIN public.positions p ON p.id=s.position_id AND p.user_id=s.user_id
  WHERE p.status IN ('active','locked')
   AND ((s.ends_at AT TIME ZONE 'UTC')::date IN (utc_today+3,utc_today+1) OR s.ends_at<=now())
   AND NOT EXISTS(SELECT 1 FROM public.bot_subscription_periods newer WHERE newer.position_id=s.position_id AND newer.ends_at>s.ends_at)
 LOOP
  reminder:=item.reminder_type;
  PERFORM public.enqueue_email_notification(item.user_id,CASE WHEN reminder='expired' THEN 'bot_subscription_expired' ELSE 'bot_subscription_expiring' END,
   jsonb_build_object('position_id',item.position_id,'period_id',item.period_id,'plan_name',item.plan_name,'ends_at',item.ends_at,'reminder_type',reminder),
   'bot_subscription:'||item.period_id::text||':'||reminder);
  queued_expiry:=queued_expiry+1;
 END LOOP;
 RETURN jsonb_build_object('dailyReportsQueued',queued_reports,'botExpiryNoticesQueued',queued_expiry);
END $$;
REVOKE ALL ON FUNCTION public.enqueue_scheduled_email_notifications() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.enqueue_scheduled_email_notifications() TO service_role;

CREATE OR REPLACE FUNCTION public.claim_email_notifications(_limit integer DEFAULT 25)
RETURNS TABLE(id uuid,recipient_user_id uuid,event_type text,payload jsonb,attempts integer)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 RETURN QUERY
 WITH picked AS (
  SELECT o.id FROM public.email_notification_outbox o
  WHERE (o.status='pending' AND o.next_attempt_at<=now()) OR (o.status='sending' AND o.locked_at<now()-interval '15 minutes')
  ORDER BY o.created_at,o.id FOR UPDATE SKIP LOCKED LIMIT greatest(1,least(coalesce(_limit,25),50))
 )
 UPDATE public.email_notification_outbox o SET status='sending',attempts=o.attempts+1,locked_at=now()
 FROM picked WHERE o.id=picked.id
 RETURNING o.id,o.recipient_user_id,o.event_type,o.payload,o.attempts;
END $$;
REVOKE ALL ON FUNCTION public.claim_email_notifications(integer) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.claim_email_notifications(integer) TO service_role;

CREATE OR REPLACE FUNCTION public.finish_email_notification(_id uuid,_sent boolean,_error text DEFAULT NULL)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 UPDATE public.email_notification_outbox SET
  status=CASE WHEN _sent THEN 'sent' WHEN attempts>=5 THEN 'failed' ELSE 'pending' END,
  sent_at=CASE WHEN _sent THEN now() ELSE sent_at END,locked_at=NULL,
  next_attempt_at=CASE WHEN _sent THEN next_attempt_at ELSE now()+make_interval(mins=>least(60,power(2,greatest(1,attempts))::integer*2)) END,
  last_error=CASE WHEN _sent THEN NULL ELSE left(coalesce(_error,'Email delivery failed'),500) END
 WHERE id=_id AND status='sending';
 RETURN FOUND;
END $$;
REVOKE ALL ON FUNCTION public.finish_email_notification(uuid,boolean,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.finish_email_notification(uuid,boolean,text) TO service_role;

CREATE OR REPLACE FUNCTION public.activate_staking_bot(_id uuid,_slug text,_amount numeric,_mode text,_trial boolean) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE t public.staking_terms%rowtype; fee numeric; end_at timestamptz; BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Forbidden'; END IF;
 PERFORM pg_advisory_xact_lock(726282); PERFORM 1 FROM public.profiles WHERE id=auth.uid() FOR UPDATE;
 IF NOT public.deposit_member_eligible(auth.uid()) THEN RETURN 'not_eligible'; END IF;
 SELECT * INTO t FROM public.staking_terms WHERE slug=_slug AND enabled FOR SHARE;
 IF NOT FOUND THEN RETURN 'plan_unavailable'; END IF;
 IF _id IS NULL OR _amount IS NULL OR _amount<t.min_amount OR _amount>t.max_amount OR _amount<>round(_amount,2) OR _mode IS NULL OR _mode NOT IN ('simple','compound') OR _trial IS NULL THEN RETURN 'invalid_amount'; END IF;
 IF EXISTS(SELECT 1 FROM public.positions WHERE id=_id) THEN
 IF EXISTS(SELECT 1 FROM public.positions WHERE id=_id AND user_id=auth.uid() AND plan_slug=_slug AND amount=_amount AND mode=_mode) THEN RETURN 'already_activated'; END IF; RETURN 'not_found'; END IF;
 IF _trial AND (t.trial_days=0 OR EXISTS(SELECT 1 FROM public.bot_trial_claims WHERE user_id=auth.uid())) THEN RETURN 'trial_used'; END IF;
 fee:=CASE WHEN _trial THEN 0 ELSE t.monthly_fee END;
 IF public.staking_wallet(auth.uid())<_amount+fee THEN RETURN 'insufficient_wallet'; END IF;
 IF public.staking_reserve_balance()<_amount*t.daily_rate*(CASE WHEN _mode='simple' THEN least(7,t.lock_days) ELSE least(30,t.lock_days) END) THEN RETURN 'reserve_required'; END IF;
 end_at:=least(now()+make_interval(days=>CASE WHEN _trial THEN t.trial_days ELSE 30 END),now()+make_interval(days=>t.lock_days));
 INSERT INTO public.positions(id,user_id,plan_slug,plan_name,asset,network,amount,mode,status,lock_days,started_at,matures_at,daily_rate_snapshot,monthly_fee_snapshot,next_reward_at) VALUES(_id,auth.uid(),t.slug,t.name,'USDT','Bitkern wallet',_amount,_mode,'active',t.lock_days,now(),now()+make_interval(days=>t.lock_days),t.daily_rate,t.monthly_fee,now()+make_interval(days=>least(t.lock_days,CASE WHEN _mode='simple' THEN 7 ELSE 30 END)));
 IF fee>0 THEN INSERT INTO public.wallet_adjustments(user_id,admin_id,direction,amount,asset,reason) VALUES(auth.uid(),auth.uid(),'debit',fee,'USDT','Bot subscription: '||_id::text); END IF;
 INSERT INTO public.bot_subscription_periods(position_id,user_id,starts_at,ends_at,fee,kind) VALUES(_id,auth.uid(),now(),end_at,fee,CASE WHEN _trial THEN 'trial' ELSE 'paid' END);
 IF _trial THEN INSERT INTO public.bot_trial_claims(user_id,position_id) VALUES(auth.uid(),_id); END IF;
 RETURN 'activated'; END; $$;
REVOKE ALL ON FUNCTION public.activate_staking_bot(uuid,text,numeric,text,boolean) FROM PUBLIC,anon; GRANT EXECUTE ON FUNCTION public.activate_staking_bot(uuid,text,numeric,text,boolean) TO authenticated;
CREATE OR REPLACE FUNCTION public.continue_bot_subscription(_id uuid) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE p public.positions%rowtype; last_end timestamptz; BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Forbidden'; END IF;
 PERFORM pg_advisory_xact_lock(726282); PERFORM 1 FROM public.profiles WHERE id=auth.uid() FOR UPDATE;
 IF NOT public.deposit_member_eligible(auth.uid()) THEN RETURN 'not_eligible'; END IF;
 SELECT * INTO p FROM public.positions WHERE id=_id AND user_id=auth.uid() FOR UPDATE;
 IF NOT FOUND OR p.monthly_fee_snapshot IS NULL THEN RETURN 'not_found'; END IF;
 IF p.matures_at<=now() OR p.status NOT IN ('active','locked') THEN RETURN 'matured'; END IF;
 SELECT max(ends_at) INTO last_end FROM public.bot_subscription_periods WHERE position_id=_id;
 IF last_end>now() THEN RETURN 'subscription_active'; END IF;
 IF public.staking_wallet(auth.uid())<p.monthly_fee_snapshot THEN RETURN 'insufficient_wallet'; END IF;
 IF p.monthly_fee_snapshot>0 THEN INSERT INTO public.wallet_adjustments(user_id,admin_id,direction,amount,asset,reason) VALUES(auth.uid(),auth.uid(),'debit',p.monthly_fee_snapshot,'USDT','Bot continuation: '||_id::text||':'||now()::text); END IF;
 INSERT INTO public.bot_subscription_periods(position_id,user_id,starts_at,ends_at,fee,kind) VALUES(_id,auth.uid(),now(),least(now()+interval '30 days',p.matures_at),p.monthly_fee_snapshot,'paid'); RETURN 'renewed'; END; $$;
REVOKE ALL ON FUNCTION public.continue_bot_subscription(uuid) FROM PUBLIC,anon; GRANT EXECUTE ON FUNCTION public.continue_bot_subscription(uuid) TO authenticated;
CREATE OR REPLACE FUNCTION public.process_staking_rewards() RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE p public.positions%rowtype; cycle_start timestamptz; days_covered numeric; reward numeric; cid uuid; processed integer:=0; blocked integer:=0; BEGIN
 PERFORM pg_advisory_xact_lock(726282);
 FOR p IN SELECT * FROM public.positions WHERE status IN ('active','locked') AND daily_rate_snapshot IS NOT NULL AND next_reward_at<=now() ORDER BY next_reward_at,id LIMIT 100 FOR UPDATE LOOP
 PERFORM 1 FROM public.profiles WHERE id=p.user_id FOR UPDATE;
 cycle_start:=coalesce((SELECT max(cycle_end) FROM public.staking_reward_cycles WHERE position_id=p.id),p.started_at);
 SELECT coalesce(sum(extract(epoch FROM (least(s.ends_at,p.next_reward_at)-greatest(s.starts_at,cycle_start)))/86400),0) INTO days_covered FROM public.bot_subscription_periods s WHERE s.position_id=p.id AND s.starts_at<p.next_reward_at AND s.ends_at>cycle_start;
 reward:=round(p.amount*p.daily_rate_snapshot*days_covered,8);
 IF reward>public.staking_reserve_balance() THEN blocked:=blocked+1; CONTINUE; END IF;
 cid:=NULL;
 IF reward>0 THEN INSERT INTO public.commissions(user_id,level,amount,asset,status,category,award_reason) VALUES(p.user_id,1,reward,'USDT','eligible','staking_reward','Funded reward cycle: '||p.id::text||':'||p.next_reward_at::text) RETURNING id INTO cid; END IF;
 INSERT INTO public.staking_reward_cycles(position_id,user_id,cycle_end,covered_days,amount,commission_id) VALUES(p.id,p.user_id,p.next_reward_at,days_covered,reward,cid);
 IF p.next_reward_at>=p.matures_at THEN UPDATE public.positions SET status='completed',next_reward_at=NULL WHERE id=p.id;
 ELSE UPDATE public.positions SET next_reward_at=least(p.next_reward_at+make_interval(days=>CASE WHEN p.mode='simple' THEN 7 ELSE 30 END),p.matures_at) WHERE id=p.id; END IF;
 processed:=processed+1;
 END LOOP;
 RETURN jsonb_build_object('processed',processed,'reserveBlocked',blocked);
END; $$;
REVOKE ALL ON FUNCTION public.process_staking_rewards() FROM PUBLIC,anon,authenticated; GRANT EXECUTE ON FUNCTION public.process_staking_rewards() TO service_role;
CREATE OR REPLACE FUNCTION public.admin_process_staking_rewards() RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Forbidden'; END IF; RETURN public.process_staking_rewards(); END; $$;
REVOKE ALL ON FUNCTION public.admin_process_staking_rewards() FROM PUBLIC,anon; GRANT EXECUTE ON FUNCTION public.admin_process_staking_rewards() TO authenticated;
CREATE OR REPLACE FUNCTION public.my_staking_workspace() RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Forbidden'; END IF;
 RETURN jsonb_build_object('wallet',public.staking_wallet(auth.uid()),'eligible',public.deposit_member_eligible(auth.uid()),'trialClaimed',EXISTS(SELECT 1 FROM public.bot_trial_claims WHERE user_id=auth.uid()),'plans',(SELECT coalesce(jsonb_agg(jsonb_build_object('slug',slug,'name',name,'min',min_amount,'max',max_amount,'lockDays',lock_days,'fee',monthly_fee,'rate',daily_rate,'trialDays',trial_days,'enabled',enabled)),'[]'::jsonb) FROM public.staking_terms),'positions',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',p.id,'rate',p.daily_rate_snapshot,'nextCycle',p.next_reward_at,'earned',(SELECT coalesce(sum(amount),0) FROM public.staking_reward_cycles WHERE position_id=p.id),'subscriptionUntil',(SELECT max(ends_at) FROM public.bot_subscription_periods WHERE position_id=p.id),'trialUntil',(SELECT max(ends_at) FROM public.bot_subscription_periods WHERE position_id=p.id AND kind='trial'),'maturesAt',p.matures_at,'status',p.status)),'[]'::jsonb) FROM public.positions p WHERE p.user_id=auth.uid() AND p.daily_rate_snapshot IS NOT NULL)); END; $$;
REVOKE ALL ON FUNCTION public.my_staking_workspace() FROM PUBLIC,anon; GRANT EXECUTE ON FUNCTION public.my_staking_workspace() TO authenticated;
CREATE OR REPLACE FUNCTION public.admin_staking_workspace() RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
 IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Forbidden'; END IF;
 RETURN jsonb_build_object('reserve',public.staking_reserve_balance(),'funding',(SELECT coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) FROM public.reward_reserve_entries r),'cycles',(SELECT coalesce(jsonb_agg(to_jsonb(c)),'[]'::jsonb) FROM (SELECT * FROM public.staking_reward_cycles ORDER BY created_at DESC LIMIT 200) c)); END; $$;
REVOKE ALL ON FUNCTION public.admin_staking_workspace() FROM PUBLIC,anon; GRANT EXECUTE ON FUNCTION public.admin_staking_workspace() TO authenticated;
CREATE OR REPLACE FUNCTION public.release_matured_principal(_id uuid) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Forbidden'; END IF; PERFORM pg_advisory_xact_lock(726282); PERFORM 1 FROM public.profiles WHERE id=auth.uid() FOR UPDATE; UPDATE public.positions SET principal_released_at=now() WHERE id=_id AND user_id=auth.uid() AND status='completed' AND matures_at<=now() AND principal_released_at IS NULL; IF FOUND THEN RETURN 'released'; END IF; RETURN 'not_found'; END; $$;
REVOKE ALL ON FUNCTION public.release_matured_principal(uuid) FROM PUBLIC,anon; GRANT EXECUTE ON FUNCTION public.release_matured_principal(uuid) TO authenticated;
CREATE OR REPLACE FUNCTION public.withdrawal_available(_id uuid) RETURNS numeric LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ WITH totals AS (SELECT coalesce((SELECT sum(amount) FROM public.commissions WHERE user_id=_id AND asset='USDT' AND status IN ('eligible','paid')),0) earnings,coalesce((SELECT sum(amount) FROM public.withdrawals WHERE user_id=_id AND asset='USDT' AND status IN ('requested','approved','paid')),0) outgoing,coalesce((SELECT sum(amount) FROM public.deposits WHERE user_id=_id AND asset='USDT' AND status='confirmed'),0) funding,coalesce((SELECT sum(amount) FROM public.positions WHERE user_id=_id AND asset='USDT' AND (status IN ('active','locked') OR (status='completed' AND principal_released_at IS NULL))),0) locked,coalesce((SELECT sum(CASE WHEN direction='credit' THEN amount ELSE -amount END) FROM public.wallet_adjustments WHERE user_id=_id AND asset='USDT'),0) adjustments) SELECT greatest(0,least(earnings-outgoing,funding-locked+adjustments+earnings-outgoing)) FROM totals; $$;
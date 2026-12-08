-- Run with psql against a development database. Every change is rolled back.
BEGIN;
DO $$
DECLARE ids uuid[]; admin_id uuid; alpha_id uuid; nano_id uuid; deposit_one uuid; deposit_two uuid; result text;
BEGIN
 SELECT array_agg(id) INTO ids FROM (SELECT id FROM public.profiles ORDER BY created_at LIMIT 3) p;
 IF array_length(ids,1)<3 THEN RAISE EXCEPTION 'Three existing development accounts required'; END IF;
 admin_id:=ids[1]; alpha_id:=ids[2]; nano_id:=ids[3];
 PERFORM set_config('bitkern.allow_referral','on',true);
 UPDATE public.profiles SET referred_by=NULL WHERE id=ANY(ids) OR referred_by=ANY(ids);
 PERFORM set_config('bitkern.allow_referral','',true);
 DELETE FROM public.user_roles WHERE user_id=ANY(ids);
 INSERT INTO public.user_roles(user_id,role) VALUES(admin_id,'admin'),(alpha_id,'alpha'),(nano_id,'nano');
 UPDATE public.profiles SET status='active' WHERE id=ANY(ids);
 PERFORM set_config('request.jwt.claim.sub',nano_id::text,true);
 BEGIN
  PERFORM public.admin_assign_downline(nano_id,alpha_id,'Unauthorized test');
  RAISE EXCEPTION 'Non-admin assignment unexpectedly allowed';
 EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'Forbidden' THEN RAISE; END IF; END;
 IF public.request_team((SELECT username FROM public.profiles WHERE id=alpha_id))<>'requested' THEN RAISE EXCEPTION 'Nano application failed'; END IF;
 -- Alpha applicants can also request either leader tier.
 PERFORM set_config('request.jwt.claim.sub',alpha_id::text,true);
 IF public.request_team((SELECT username FROM public.profiles WHERE id=nano_id))<>'requested' THEN RAISE EXCEPTION 'Alpha-to-Nano application failed'; END IF;
 UPDATE public.team_requests SET status='declined',responded_at=now() WHERE member_id=alpha_id AND status='pending';
 IF public.request_team((SELECT username FROM public.profiles WHERE id=admin_id))<>'leader_not_found' THEN RAISE EXCEPTION 'Admin accepted as a leader'; END IF;
 -- Return to Nano for the existing placement and deposit checks.
 PERFORM set_config('request.jwt.claim.sub',nano_id::text,true);
 PERFORM set_config('request.jwt.claim.sub',admin_id::text,true);
 IF public.admin_assign_downline(nano_id,alpha_id,'Integration test')<>'assigned' THEN RAISE EXCEPTION 'Admin placement failed'; END IF;
 IF (SELECT referred_by FROM public.profiles WHERE id=nano_id) IS DISTINCT FROM alpha_id THEN RAISE EXCEPTION 'Placement not immediate'; END IF;
 IF EXISTS(SELECT 1 FROM public.team_requests WHERE member_id=nano_id AND status='pending') THEN RAISE EXCEPTION 'Pending request not cancelled'; END IF;
 IF public.admin_assign_downline(alpha_id,alpha_id,'Invalid self placement')<>'cycle' THEN RAISE EXCEPTION 'Self placement allowed'; END IF;
 DELETE FROM public.member_first_deposits WHERE user_id=nano_id;
 INSERT INTO public.deposits(user_id,asset,network,amount,status) VALUES(nano_id,'USDT','test',100,'confirmed') RETURNING id INTO deposit_one;
 INSERT INTO public.deposits(user_id,asset,network,amount,status) VALUES(nano_id,'USDT','test',200,'confirmed') RETURNING id INTO deposit_two;
 IF (SELECT sum(amount) FROM public.commissions WHERE deposit_id IN (deposit_one,deposit_two))<>10 THEN RAISE EXCEPTION 'First deposit 10 percent failed'; END IF;
 IF EXISTS(SELECT 1 FROM public.commissions WHERE deposit_id=deposit_two) THEN RAISE EXCEPTION 'Repeat deposit awarded'; END IF;
 UPDATE public.deposits SET status='completed' WHERE id=deposit_one;
 IF (SELECT count(*) FROM public.commissions WHERE deposit_id=deposit_one)<>1 THEN RAISE EXCEPTION 'Duplicate commission'; END IF;
 IF (SELECT rate_snapshot FROM public.commissions WHERE deposit_id=deposit_one)<>10 THEN RAISE EXCEPTION 'Incorrect fixed rate'; END IF;
 UPDATE public.deposits SET status='reversed' WHERE id=deposit_one;
 IF (SELECT status FROM public.commissions WHERE deposit_id=deposit_one)<>'reversed' THEN RAISE EXCEPTION 'Reversal failed'; END IF;
 UPDATE public.deposits SET status='confirmed' WHERE id=deposit_one;
 IF (SELECT status FROM public.commissions WHERE deposit_id=deposit_one)<>'reversed' THEN RAISE EXCEPTION 'Re-awarded reversed deposit'; END IF;
 BEGIN
  UPDATE public.user_roles SET role='nano' WHERE user_id=alpha_id;
  RAISE EXCEPTION 'Downgrade with downline allowed';
 EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'Reassign this Alpha downline before changing their role' THEN RAISE; END IF; END;
 IF NOT public.admin_set_role(nano_id,'alpha') THEN RAISE EXCEPTION 'Promotion failed'; END IF;
 IF (SELECT referred_by FROM public.profiles WHERE id=nano_id) IS DISTINCT FROM alpha_id THEN RAISE EXCEPTION 'Promotion lost Alpha lineage'; END IF;
 IF public.admin_assign_downline(alpha_id,nano_id,'Cycle test')<>'cycle' THEN RAISE EXCEPTION 'Cycle allowed'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.admin_audit WHERE actor_id=admin_id AND action='admin_team_assignment' AND target LIKE '%'||nano_id::text||'%') THEN RAISE EXCEPTION 'Assignment audit missing'; END IF;
 RAISE NOTICE 'Leadership integration checks passed; changes will be rolled back';
END $$;
ROLLBACK;
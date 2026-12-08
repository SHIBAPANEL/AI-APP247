-- Alpha upgrade and referral reward-tier regression test.
-- Run only against a disposable development database with at least seven profiles.
-- Every fixture mutation, deposit, commission and audit row is rolled back.
BEGIN;
DO $$
DECLARE
  ids uuid[];
  admin_id uuid;
  root_nano_id uuid;
  alpha_sponsor_id uuid;
  nano_sponsor_id uuid;
  promoted_id uuid;
  existing_downline_id uuid;
  new_downline_id uuid;
  old_deposit_one uuid;
  old_deposit_two uuid;
  new_deposit_one uuid;
  new_deposit_two uuid;
  snapshot_rate numeric;
  workspace jsonb;
BEGIN
  SELECT array_agg(id) INTO ids
  FROM (SELECT id FROM public.profiles ORDER BY created_at LIMIT 7) p;

  IF coalesce(array_length(ids, 1), 0) < 7 THEN
    RAISE EXCEPTION 'Seven development accounts are required';
  END IF;

  admin_id := ids[1];
  root_nano_id := ids[2];
  alpha_sponsor_id := ids[3];
  nano_sponsor_id := ids[4];
  promoted_id := ids[5];
  existing_downline_id := ids[6];
  new_downline_id := ids[7];

  -- Isolate the fixture. The transaction is always rolled back below.
  PERFORM set_config('bitkern.allow_referral', 'on', true);
  UPDATE public.profiles
  SET referred_by = NULL
  WHERE id = ANY(ids) OR referred_by = ANY(ids);
  PERFORM set_config('bitkern.allow_referral', '', true);

  DELETE FROM public.team_requests
  WHERE member_id = ANY(ids) OR leader_id = ANY(ids);
  DELETE FROM public.user_roles WHERE user_id = ANY(ids);

  INSERT INTO public.user_roles(user_id, role) VALUES
    (admin_id, 'admin'),
    (root_nano_id, 'nano'),
    (alpha_sponsor_id, 'nano'),
    (nano_sponsor_id, 'nano'),
    (promoted_id, 'nano'),
    (existing_downline_id, 'nano'),
    (new_downline_id, 'nano');

  UPDATE public.profiles SET status = 'active' WHERE id = ANY(ids);

  -- Root Nano -> Nano to promote -> existing Nano downline.
  -- The first upgrade must preserve that downline at the Nano 5% rate.
  PERFORM set_config('bitkern.allow_referral', 'on', true);
  UPDATE public.profiles SET referred_by = root_nano_id WHERE id = alpha_sponsor_id;
  UPDATE public.profiles SET referred_by = alpha_sponsor_id WHERE id = nano_sponsor_id;
  PERFORM set_config('bitkern.allow_referral', '', true);

  PERFORM set_config('request.jwt.claim.sub', admin_id::text, true);
  IF NOT public.admin_set_role(alpha_sponsor_id, 'alpha') THEN
    RAISE EXCEPTION 'First Nano to Alpha promotion with Nano sponsor and existing downline was rejected';
  END IF;

  IF (SELECT referred_by FROM public.profiles WHERE id = nano_sponsor_id)
      IS DISTINCT FROM alpha_sponsor_id
     OR (SELECT rate FROM public.referral_reward_snapshots
         WHERE member_id = nano_sponsor_id AND referrer_id = alpha_sponsor_id) <> 5 THEN
    RAISE EXCEPTION 'First promotion did not preserve its existing Nano downline and 5%% rate';
  END IF;

  -- The same guard must protect the DELETE path used by admin_set_role.
  BEGIN
    PERFORM public.admin_set_role(alpha_sponsor_id, 'nano');
    RAISE EXCEPTION 'Alpha with an existing downline was downgraded through admin_set_role';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM <> 'Reassign this Alpha downline before changing their role' THEN
      RAISE;
    END IF;
  END;

  IF NOT public.has_role(alpha_sponsor_id, 'alpha') THEN
    RAISE EXCEPTION 'Blocked Alpha downgrade changed the member role';
  END IF;

  -- A Nano sponsor then refers the second Nano to promote, who already has a Nano child.
  PERFORM set_config('bitkern.allow_referral', 'on', true);
  UPDATE public.profiles SET referred_by = nano_sponsor_id WHERE id = promoted_id;
  UPDATE public.profiles SET referred_by = promoted_id WHERE id = existing_downline_id;
  PERFORM set_config('bitkern.allow_referral', '', true);

  -- Promote while retaining the original Nano upline and existing Nano child.
  IF NOT public.admin_set_role(promoted_id, 'alpha') THEN
    RAISE EXCEPTION 'Second Nano to Alpha promotion was rejected';
  END IF;

  IF NOT public.has_role(promoted_id, 'alpha') OR public.has_role(promoted_id, 'nano') THEN
    RAISE EXCEPTION 'Promoted member does not have the Alpha role exclusively';
  END IF;

  IF (SELECT referred_by FROM public.profiles WHERE id = promoted_id)
      IS DISTINCT FROM nano_sponsor_id THEN
    RAISE EXCEPTION 'Promotion changed the promoted member''s existing Nano sponsor';
  END IF;

  IF (SELECT referred_by FROM public.profiles WHERE id = existing_downline_id)
      IS DISTINCT FROM promoted_id THEN
    RAISE EXCEPTION 'Promotion moved or detached an existing Nano downline';
  END IF;

  IF (SELECT rate FROM public.referral_reward_snapshots
      WHERE member_id = existing_downline_id AND referrer_id = promoted_id) <> 5 THEN
    RAISE EXCEPTION 'Existing Nano downline did not retain the 5%% reward snapshot';
  END IF;

  -- A referral made after promotion must capture Alpha's 10% first-deposit tier.
  PERFORM set_config('bitkern.allow_referral', 'on', true);
  UPDATE public.profiles SET referred_by = promoted_id WHERE id = new_downline_id;
  PERFORM set_config('bitkern.allow_referral', '', true);

  IF (SELECT rate FROM public.referral_reward_snapshots
      WHERE member_id = new_downline_id AND referrer_id = promoted_id) <> 10 THEN
    RAISE EXCEPTION 'New Alpha downline did not receive the 10%% reward snapshot';
  END IF;

  -- Existing Nano downline: 5% on each confirmed deposit, even after promotion.
  INSERT INTO public.deposits(user_id, asset, network, amount, status)
  VALUES (existing_downline_id, 'USDT', 'test', 100, 'confirmed')
  RETURNING id INTO old_deposit_one;

  INSERT INTO public.deposits(user_id, asset, network, amount, status)
  VALUES (existing_downline_id, 'USDT', 'test', 100, 'confirmed')
  RETURNING id INTO old_deposit_two;

  SELECT rate INTO snapshot_rate FROM public.deposit_commission_snapshots
  WHERE deposit_id = old_deposit_one;
  IF snapshot_rate <> 5 THEN
    RAISE EXCEPTION 'First existing-downline deposit used %, expected 5%%', snapshot_rate;
  END IF;

  SELECT rate INTO snapshot_rate FROM public.deposit_commission_snapshots
  WHERE deposit_id = old_deposit_two;
  IF snapshot_rate <> 5 THEN
    RAISE EXCEPTION 'Subsequent existing-downline deposit used %, expected 5%%', snapshot_rate;
  END IF;

  IF (SELECT count(*) FROM public.commissions
      WHERE user_id = promoted_id
        AND from_user_id = existing_downline_id
        AND deposit_id IN (old_deposit_one, old_deposit_two)
        AND rate_snapshot = 5) <> 2 THEN
    RAISE EXCEPTION 'Existing Nano downline did not receive both 5%% commission records';
  END IF;

  -- New Alpha downline: 10% on its first confirmed deposit only.
  INSERT INTO public.deposits(user_id, asset, network, amount, status)
  VALUES (new_downline_id, 'USDT', 'test', 100, 'confirmed')
  RETURNING id INTO new_deposit_one;

  INSERT INTO public.deposits(user_id, asset, network, amount, status)
  VALUES (new_downline_id, 'USDT', 'test', 100, 'confirmed')
  RETURNING id INTO new_deposit_two;

  SELECT rate INTO snapshot_rate FROM public.deposit_commission_snapshots
  WHERE deposit_id = new_deposit_one;
  IF snapshot_rate <> 10 THEN
    RAISE EXCEPTION 'New Alpha downline first deposit used %, expected 10%%', snapshot_rate;
  END IF;

  SELECT rate INTO snapshot_rate FROM public.deposit_commission_snapshots
  WHERE deposit_id = new_deposit_two;
  IF snapshot_rate <> 0 THEN
    RAISE EXCEPTION 'New Alpha downline subsequent deposit used %, expected 0%%', snapshot_rate;
  END IF;

  IF (SELECT count(*) FROM public.commissions
      WHERE user_id = promoted_id
        AND from_user_id = new_downline_id
        AND deposit_id = new_deposit_one
        AND rate_snapshot = 10
        AND category = 'direct_first_deposit') <> 1 THEN
    RAISE EXCEPTION 'New Alpha downline first-deposit commission was not recorded at 10%%';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.commissions
    WHERE user_id = promoted_id AND from_user_id = new_downline_id
      AND deposit_id = new_deposit_two
  ) THEN
    RAISE EXCEPTION 'New Alpha downline incorrectly received a second-deposit commission';
  END IF;

  -- Nano sponsor retains the normal direct-team view of its Alpha downline.
  PERFORM set_config('request.jwt.claim.sub', nano_sponsor_id::text, true);
  IF NOT EXISTS (
    SELECT 1 FROM public.referral_tree(100)
    WHERE member_id = promoted_id AND depth = 1
  ) THEN
    RAISE EXCEPTION 'Nano sponsor can no longer see its direct Alpha downline';
  END IF;

  -- Promoted Alpha receives the existing full-tree and leadership workspace benefits.
  PERFORM set_config('request.jwt.claim.sub', promoted_id::text, true);
  IF NOT EXISTS (
    SELECT 1 FROM public.referral_tree(100)
    WHERE member_id = existing_downline_id AND depth = 1
  ) OR NOT EXISTS (
    SELECT 1 FROM public.referral_tree(100)
    WHERE member_id = new_downline_id AND depth = 1
  ) THEN
    RAISE EXCEPTION 'Promoted Alpha cannot see both existing and new direct downlines';
  END IF;

  workspace := public.leadership_workspace();
  IF NOT EXISTS (
    SELECT 1
    FROM jsonb_array_elements(workspace) AS items(member)
    WHERE member->>'id' = existing_downline_id::text
      AND member->>'leaderId' = promoted_id::text
  ) THEN
    RAISE EXCEPTION 'Existing Nano downline is missing from the Alpha leadership workspace';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.admin_audit
    WHERE actor_id = admin_id
      AND action = 'set_role'
      AND target = promoted_id::text
  ) THEN
    RAISE EXCEPTION 'The existing role-change audit record was not written';
  END IF;

  RAISE NOTICE 'Alpha upgrade, Nano/Alpha benefits, referral-tier snapshots and deposit commissions passed';
END;
$$;
ROLLBACK;

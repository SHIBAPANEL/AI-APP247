import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  asAdjustment,
  asAirdrop,
  asCommission,
  asLedger,
  asPosition,
  num,
  str,
} from "./console-mappers";
import { availableBalance, buildDailySeries, earnedValue, foldIntoSeries, stakedValue } from "./balance";
import { parseCatalog } from "./configuration";
import type { AdminMember, AdminSnapshot, ConsoleRole } from "./console-types";
import { z } from "zod";
import { identityReviewSchema, identityReviewPending } from "./admin-operations";

export const getAdminSnapshot = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<AdminSnapshot> => {
    const { supabase, userId } = context;

    // Every admin surface re-checks the role server-side; a route redirect
    // alone never protects the endpoint behind a server function.
    const { data: isAdmin } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
    if (!isAdmin) throw new Error("Forbidden");

    const [
      profiles,
      roles,
      kyc,
      positions,
      deposits,
      withdrawals,
      commissions,
      airdrops,
      nominations,
      badges,
      audit,
      adjustments,
    ] = await Promise.all([
      supabase.from("profiles").select("*").order("created_at", { ascending: false }),
      supabase.from("user_roles").select("user_id, role"),
      supabase.from("kyc_submissions").select("*"),
      supabase.from("positions").select("*").order("created_at", { ascending: false }),
      supabase.from("deposits").select("*").order("created_at", { ascending: false }),
      supabase.from("withdrawals").select("*").order("created_at", { ascending: false }),
      supabase.from("commissions").select("*").order("created_at", { ascending: false }),
      supabase.from("airdrops").select("*").order("created_at", { ascending: false }),
      supabase.from("alpha_nominations").select("*").order("created_at", { ascending: false }),
      supabase.from("user_badges").select("*").order("awarded_at", { ascending: false }),
      supabase.from("admin_audit").select("*").order("created_at", { ascending: false }).limit(100),
      supabase.from("wallet_adjustments").select("*").order("created_at", { ascending: false }),
    ]);

    if ([profiles, roles, kyc, positions, deposits, withdrawals, commissions, airdrops, nominations, badges, audit, adjustments].some(result => result.error)) {
      throw new Error("Admin records are unavailable. Refresh or complete the website setup.");
    }

    const rolesByUser = new Map<string, string[]>();
    for (const r of roles.data ?? []) {
      const key = str(r["user_id"]);
      rolesByUser.set(key, [...(rolesByUser.get(key) ?? []), str(r["role"])]);
    }
    const kycByUser = new Map<string, string>();
    for (const k of kyc.data ?? []) kycByUser.set(str(k["user_id"]), str(k["status"]));

    const allPositions = (positions.data ?? []).map((p) => ({
      ...asPosition(p),
      memberId: str(p["user_id"]),
    }));
    const allDeposits = (deposits.data ?? []).map((d) => ({
      ...asLedger(d),
      memberId: str(d["user_id"]),
    }));
    const allWithdrawals = (withdrawals.data ?? []).map((w) => ({
      ...asLedger(w),
      memberId: str(w["user_id"]),
    }));
    const allCommissions = (commissions.data ?? []).map((c) => ({
      ...asCommission(c),
      memberId: str(c["user_id"]),
    }));
    const allAdjustments = (adjustments.data ?? []).map((a) => ({
      ...asAdjustment(a),
      memberId: str(a["user_id"]),
    }));

    const members: AdminMember[] = (profiles.data ?? []).map((p) => {
      const owned = rolesByUser.get(str(p["id"])) ?? [];
      const id = str(p["id"]);
      const mine = {
        positions: allPositions.filter((x) => x.memberId === id),
        deposits: allDeposits.filter((x) => x.memberId === id),
        withdrawals: allWithdrawals.filter((x) => x.memberId === id),
        commissions: allCommissions.filter((x) => x.memberId === id),
        adjustments: allAdjustments.filter((x) => x.memberId === id),
      };
      return {
        id,
        leaderId: p.referred_by,
        name: str(p["display_name"]) || "Member",
        username: str(p["username"]),
        email: str(p["email"]),
        phone: str(p["phone"]),
        country: str(p["country"]),
        walletAddress: str(p["wallet_address"]),
        code: str(p["referral_code"]),
        role: (owned.includes("admin")
          ? "admin"
          : owned.includes("alpha")
            ? "alpha"
            : "nano") as ConsoleRole,
        joinedAt: str(p["created_at"]),
        kycStatus: kycByUser.get(id) ?? "not_started",
        network: str(p["preferred_network"]),
        status: str(p["status"]) || "active",
        staked: stakedValue(mine.positions),
        earned: earnedValue(mine.commissions, mine.adjustments),
        balance: availableBalance(mine),
        leaderboardVisible: p.leaderboard_visible,
      };
    });

    const openPositions = allPositions.filter((p) => ["active", "locked"].includes(p.status));

    // Daily activity series (last 400 days) for the overview trend charts.
    const trends = buildDailySeries(400);
    foldIntoSeries(
      trends,
      (profiles.data ?? []).map((p) => ({ createdAt: str(p["created_at"]) })),
      "signups",
    );
    foldIntoSeries(trends, allDeposits.filter(d => d.status === "confirmed").map(d => ({ ...d, createdAt: d.reviewedAt ?? d.createdAt })), "deposits", "depositValue");
    foldIntoSeries(trends, allWithdrawals, "withdrawals");
    foldIntoSeries(trends, allCommissions, "commissions", "commissionValue");
    foldIntoSeries(trends, allPositions, "positions");

    return {
      identities: (kyc.data ?? []).map(k => ({ id: k.id, userId: k.user_id, status: k.status, submittedAt: k.submitted_at, reviewedAt: k.reviewed_at, reviewedBy: k.reviewed_by, reviewReason: k.review_reason ?? "", hasDocument: Boolean(k.front_document_ref && k.selfie_document_ref) })),
      members,
      nominations: (nominations.data ?? []).map((n) => ({
        id: n.id,
        nomineeId: n.nominee_id,
        nominatedBy: n.nominated_by,
        reason: n.reason,
        status: n.status,
        createdAt: n.created_at,
        reviewNote: n.review_note ?? "",
      })),
      badges: (badges.data ?? []).map((b) => ({
        id: b.id,
        userId: b.user_id,
        key: b.badge_key,
        name: b.badge_name,
        awardedAt: b.awarded_at,
      })),
      audit: (audit.data ?? []).map((a) => ({
        id: a.id,
        action: a.action,
        target: a.target ?? "",
        createdAt: a.created_at,
      })),
      positions: allPositions,
      deposits: allDeposits,
      withdrawals: allWithdrawals,
      commissions: allCommissions,
      airdrops: (airdrops.data ?? []).map(asAirdrop),
      adjustments: allAdjustments,
      trends,
      reports: {
        members: members.length,
        activePositions: openPositions.length,
        stakedValue: openPositions.reduce((s, p) => s + p.amount, 0),
        pendingDeposits: allDeposits.filter((d) =>
          ["pending", "awaiting_confirmation"].includes(d.status),
        ).length,
        pendingWithdrawals: allWithdrawals.filter((w) =>
          ["requested", "approved"].includes(w.status),
        ).length,
        pendingKyc: (kyc.data ?? []).filter(k => identityReviewPending(k.status) && !rolesByUser.get(k.user_id)?.includes("admin")).length,
        commissionsPaid: allCommissions
          .filter((c) => c.status === "paid")
          .reduce((s, c) => s + c.amount, 0),
        commissionsPending: allCommissions
          .filter((c) => ["pending", "eligible"].includes(c.status))
          .reduce((s, c) => s + c.amount, 0),
        totalEarned: members.reduce((s, m) => s + m.earned, 0),
        availableBalances: members.reduce((s, m) => s + m.balance, 0),
        suspended: members.filter((m) => m.status !== "active").length,
      },
    };
  });

export const setMemberStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { userId: string; status: string }) => input)
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: isAdmin } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
    if (!isAdmin) throw new Error("Forbidden");

    const { supabaseAdmin: supportDb } = await import("@/integrations/supabase/client.server");
    const { data: activeSupport } = await supportDb.from("admin_support_sessions").select("id")
      .eq("admin_id", context.userId).eq("member_id", str(data.userId))
      .is("ended_at", null).gt("expires_at", new Date().toISOString()).limit(1);
    if (activeSupport?.length) return { changed: false, message: "End the support session before using privileged account controls." };
    const status = str(data.status);
    if (!["active", "suspended", "banned"].includes(status))
      return { changed: false, message: "That account status isn't recognised." };

    const { data: changed, error } = await supabase.rpc("admin_set_status", {
      _user_id: str(data.userId),
      _status: status,
    });
    if (error || !changed)
      return { changed: false, message: "We couldn't update that account status." };

    // A banned account must not be able to sign in at all; lifting a ban
    // restores sign-in. Suspension is enforced inside the console only.
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.auth.admin.updateUserById(str(data.userId), {
      ban_duration: status === "banned" ? "876000h" : "none",
    });
    return {
      changed: true,
      message:
        status === "active"
          ? "Account reinstated."
          : status === "suspended"
            ? "Account suspended."
            : "Account banned and signed out.",
    };
  });

export const adjustMemberBalance = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (input: { userId: string; direction: string; amount: number; asset: string; reason: string }) =>
      input,
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: isAdmin } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
    if (!isAdmin) throw new Error("Forbidden");

    const { supabaseAdmin: supportDb } = await import("@/integrations/supabase/client.server");
    const { data: activeSupport } = await supportDb.from("admin_support_sessions").select("id")
      .eq("admin_id", context.userId).eq("member_id", str(data.userId))
      .is("ended_at", null).gt("expires_at", new Date().toISOString()).limit(1);
    if (activeSupport?.length) return { changed: false, message: "End the support session before using privileged account controls." };
    // Admin funding is a completed deposit; deductions stay ledger debits. Both carry a reference.
    const credit = str(data.direction) !== "debit";
    const { data: result, error } = credit
      ? await supabase.rpc("admin_fund_member", {
          _user_id: str(data.userId),
          _amount: num(data.amount),
          _reference: str(data.reason),
        })
      : await supabase.rpc("admin_adjust_balance", {
          _user_id: str(data.userId),
          _direction: "debit",
          _amount: num(data.amount),
          _asset: str(data.asset),
          _reason: str(data.reason),
        });
    const messages: Record<string, string> = {
      bad_direction: "Choose deposit or deduction.",
      bad_amount: "Enter an amount above zero.",
      reason_required: "Add a reference of at least 3 characters.",
      reference_required: "Add a reference of at least 3 characters.",
      duplicate_reference: "This reference has already been used for another deposit.",
      not_found: "That account was not found.",
    };
    const ok = !error && typeof result === "string" && !messages[result];
    return {
      ok,
      message: ok
        ? credit ? "Deposit completed and credited." : "Deduction recorded."
        : (messages[str(result)] ?? "We couldn't record that entry."),
    };
  });

export const setMemberRole = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { userId: string; role: ConsoleRole }) => input)
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: isAdmin } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
    if (!isAdmin) throw new Error("Forbidden");

    const { supabaseAdmin: supportDb } = await import("@/integrations/supabase/client.server");
    const { data: activeSupport } = await supportDb.from("admin_support_sessions").select("id")
      .eq("admin_id", context.userId).eq("member_id", str(data.userId))
      .is("ended_at", null).gt("expires_at", new Date().toISOString()).limit(1);
    if (activeSupport?.length) return { changed: false, message: "End the support session before using privileged account controls." };
    const target = str(data.userId);
    const role = str(data.role) as ConsoleRole;
    if (!["nano", "alpha", "admin"].includes(role))
      return { changed: false, message: "That console level isn't recognised." };
    // An admin must not be able to lock themselves out of their own account.
    if (target === userId && role !== "admin")
      return { changed: false, message: "You can't remove your own admin access." };

    const { data: changed, error } = await supabase.rpc("admin_set_role", {
      _user_id: target,
      _role: role,
    });
    if (error || !changed)
      return { changed: false, message: "We couldn't change this level. Check the member's eligibility and any existing Alpha downline restrictions." };
    return { changed: true, message: "Console level updated." };
  });

export const createAirdrop = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (input: {
      title: string;
      description: string;
      asset: string;
      amount: number;
      status: string;
    }) => input,
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: isAdmin } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
    if (!isAdmin) throw new Error("Forbidden");

    const title = str(data.title).trim().slice(0, 90);
    const amount = num(data.amount);
    const status = ["draft", "live", "closed"].includes(str(data.status))
      ? str(data.status)
      : "draft";
    if (!title) return { created: false, message: "Give the airdrop a title." };
    if (!(amount > 0)) return { created: false, message: "Enter an amount above zero." };

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("airdrops").insert({
      title,
      description: str(data.description).trim().slice(0, 500) || null,
      asset: str(data.asset).trim().slice(0, 20) || "USDT",
      amount,
      status,
      created_by: userId,
    });
    if (error)
      return { created: false, message: "We couldn't save the airdrop. Please try again." };
    return { created: true, message: "Airdrop saved." };
  });

export const reviewNomination = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string; approve: boolean; note: string }) => input)
  .handler(async ({ data, context }) => {
    const { data: result, error } = await context.supabase.rpc("review_alpha_nomination", {
      _id: str(data.id),
      _approve: data.approve === true,
      _note: str(data.note),
    });
    return {
      ok: !error && result === "reviewed",
      message:
        error || result !== "reviewed"
          ? "That nomination could not be reviewed."
          : data.approve
            ? "Approved — Alpha access is now granted."
            : "Nomination declined.",
    };
  });

export const saveAdminChanges = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { kind: string; id?: string; values: Record<string, unknown> }) => input)
  .handler(async ({ data, context }) => {
    const { data: allowed } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!allowed) throw new Error("Forbidden");
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    if (data.kind === "member" && data.id) {
      const { data: activeSupport } = await db.from("admin_support_sessions").select("id")
        .eq("admin_id", context.userId).eq("member_id", data.id)
        .is("ended_at", null).gt("expires_at", new Date().toISOString()).limit(1);
      if (activeSupport?.length) return { ok: false, message: "Use the active support session to make this profile change." };
    }
    const v = data.values;
    let error: { message: string } | null = null;
    if (data.kind === "catalog") {
      let catalog;
      try {
        catalog = parseCatalog(v);
      } catch {
        return {
          ok: false,
          message: "Check the settings: amounts, statuses and required fields must be valid.",
        };
      }
      const result = await context.supabase.rpc("admin_save_catalog", { _value: catalog as never });
      if (result.error || result.data !== "saved")
        return {
          ok: false,
          message: result.error?.code === "PGRST202"
            ? "Bot saving needs the latest database update (0017) on this site."
            : "The bot catalog could not be saved.",
        };
      return { ok: true, message: "Changes saved." };
    } else if (data.kind === "member" && data.id) {
      const name = str(v["name"]).trim(),
        username = str(v["username"]).trim().toLowerCase();
      if (!name || name.length > 80 || !/^[a-z0-9_]{3,20}$/.test(username))
        return { ok: false, message: "Use a name and a valid 3–20 character username." };
      const result = await db
        .from("profiles")
        .update({
          display_name: name,
          username,
          preferred_network: str(v["network"]).slice(0, 60),
          wallet_address: str(v["walletAddress"]).slice(0, 120),
        })
        .eq("id", data.id)
        .select("id");
      error = result.error;
      if (!result.data?.length && !error)
        return { ok: false, message: "That account was not found." };
    } else if (data.kind === "award") {
      const name = str(v["name"]).trim(),
        key = str(v["key"]).trim();
      if (!name || !key || !data.id) return { ok: false, message: "Choose a user and badge." };
      const existing = await db
        .from("user_badges")
        .select("id")
        .eq("user_id", data.id)
        .eq("badge_key", key)
        .limit(1);
      if (existing.data?.length) return { ok: false, message: "That user already has this badge." };
      const result = await db
        .from("user_badges")
        .insert({ user_id: data.id, badge_key: key, badge_name: name });
      error = result.error;
    } else if (data.kind === "revoke-badge" && data.id) {
      const result = await db.from("user_badges").delete().eq("id", data.id);
      error = result.error;
    } else if (data.kind === "airdrop" && data.id) {
      const amount = num(v["amount"]),
        title = str(v["title"]).trim(),
        status = str(v["status"]);
      if (!title || amount <= 0 || !["draft", "live", "closed"].includes(status))
        return { ok: false, message: "Check the title, amount and status." };
      const result = await db
        .from("airdrops")
        .update({
          title: title.slice(0, 90),
          amount,
          status,
          description: str(v["description"]).slice(0, 500),
          asset: str(v["asset"]).slice(0, 20),
        })
        .eq("id", data.id);
      error = result.error;
    } else if (data.kind === "kyc" && data.id) {
      return { ok: false, message: "Use the Verification page to inspect the document and record a decision reason." };
    } else return { ok: false, message: "That change is not supported." };
    if (error)
      return {
        ok: false,
        message: "We couldn't save that change. Check the details and try again.",
      };
    await db
      .from("admin_audit")
      .insert({ actor_id: context.userId, action: data.kind, target: data.id ?? "catalog" });
    return { ok: true, message: "Changes saved." };
  });

export const awardQualifiedRecruitBadge = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { userId: string; badgeName: string }) => input)
  .handler(async ({ data, context }) => {
    const { data: result, error } = await context.supabase.rpc("admin_award_recruit_badge", {
      _user: str(data.userId),
      _badge_name: str(data.badgeName),
    });
    const messages: Record<string, string> = {
      awarded: "Recruit badge awarded after checking direct active stakers.",
      not_eligible: "This member has not reached the direct active-staker requirement for that badge.",
      invalid_badge: "That is not a recognised recruit badge.",
      already_awarded: "This member already has that badge.",
      member_required: "Choose an active Nano or Alpha member.",
    };
    return { ok: !error && result === "awarded", message: error ? "The badge could not be awarded. Refresh and try again." : (messages[str(result)] ?? "The badge could not be awarded.") };
  });

export const reviewAlphaProgrammeAward = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string; approve: boolean; reason: string }) => input)
  .handler(async ({ data, context }) => {
    const reason = str(data.reason).trim();
    if (reason.length < 3 || reason.length > 1000)
      return { ok: false, message: "Add a decision reason of 3–1,000 characters." };
    const { data: result, error } = await context.supabase.rpc("admin_review_alpha_award", {
      _id: str(data.id),
      _approve: data.approve === true,
      _reason: reason,
    });
    const messages: Record<string, string> = {
      approved: "Award approved. It is now included in eligible earnings and can follow the normal withdrawal process.",
      rejected: "Award rejected and marked forfeited.",
      not_found: "That reviewed award was not found.",
      already_reviewed: "That award has already been reviewed. Refresh the ledger.",
      invalid_award: "Only pending administrator-reviewed Alpha awards can be decided here.",
      reason_required: "Add a decision reason of at least three characters.",
    };
    return {
      ok: !error && (result === "approved" || result === "rejected"),
      message: error ? "The award decision could not be saved. Refresh and try again." : (messages[str(result)] ?? "The award decision could not be saved."),
    };
  });

export const getIdentityDocument = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ userId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: allowed } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (!allowed) throw new Error("Forbidden");
    const { data: submission, error } = await context.supabase.from("kyc_submissions").select("front_document_ref,selfie_document_ref").eq("user_id", data.userId).maybeSingle();
    const frontPath = submission?.front_document_ref, selfiePath = submission?.selfie_document_ref;
    if (error || !frontPath || !selfiePath || !frontPath.startsWith(`${data.userId}/`) || !selfiePath.startsWith(`${data.userId}/`)) return { frontUrl: null, selfieUrl: null, message: "The front ID image and holding-ID photo are not both available. Ask the member to resubmit." };
    const storage = context.supabase.storage.from("kyc-documents");
    const [front, selfie] = await Promise.all([storage.createSignedUrl(frontPath, 300), storage.createSignedUrl(selfiePath, 300)]);
    return { frontUrl: front.error ? null : front.data?.signedUrl ?? null, selfieUrl: selfie.error ? null : selfie.data?.signedUrl ?? null, message: "One or both identity images could not be opened." };
  });

export const reviewIdentity = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => identityReviewSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin: supportDb } = await import("@/integrations/supabase/client.server");
    const { data: activeSupport } = await supportDb.from("admin_support_sessions").select("id")
      .eq("admin_id", context.userId).eq("member_id", data.userId)
      .is("ended_at", null).gt("expires_at", new Date().toISOString()).limit(1);
    if (activeSupport?.length) return { ok: false, message: "End the support session before making identity decisions." };
    const { data: result, error } = await context.supabase.rpc("admin_review_identity", { _user_id: data.userId, _status: data.status, _reason: data.reason, _submitted_at: data.expectedSubmittedAt });
    const messages: Record<string, string> = { submission_changed: "This submission changed. Refresh before reviewing it.", already_reviewed: "This submission has already been decided. Refresh the queue.", document_missing: "The private document is missing. Approval is blocked.", reason_required: "Add a decision reason of 3–1,000 characters.", not_found: "This submission was not found." };
    return { ok: !error && result === "reviewed", message: error ? "Verification review is unavailable. Complete the latest website setup." : result === "reviewed" ? "Identity decision saved." : messages[str(result)] ?? "The review could not be saved." };
  });


const supportInput = z.object({ userId: z.string().uuid() });

export const startMemberSupport = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => supportInput.parse(input))
  .handler(async ({ data, context }) => {
    let stage = "admin authorization";
    let sessionId: string | null = null;
    try {
      const { data: allowed, error: roleError } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
      if (roleError) return { ok: false, message: "Admin authorization could not be verified. Refresh the admin session and try again." };
      if (!allowed || data.userId === context.userId) throw new Error("Forbidden");

      stage = "loading the secure Supabase admin service";
      const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");

      stage = "checking the member account";
      const { data: target, error: targetError } = await db.from("profiles").select("id,status").eq("id", data.userId).maybeSingle();
      if (targetError) {
        console.error("[admin] Support member lookup failed:", targetError);
        return { ok: false, message: "The member profile could not be checked. See the server log for the lookup error." };
      }
      if (!target || target.status === "banned" || target.status === "deleted")
        return { ok: false, message: "This member account is unavailable for support." };

      stage = "verifying the member sign-in identity";
      const { data: authResult, error: authError } = await db.auth.admin.getUserById(data.userId);
      const email = authResult?.user?.email;
      if (authError || !email) {
        console.error("[admin] Support identity lookup failed:", authError);
        return { ok: false, message: "The member's sign-in account could not be verified. See the server log for the identity lookup error." };
      }

      stage = "creating the support-session record (migration 0022)";
      const { data: session, error: sessionError } = await db.from("admin_support_sessions")
        .insert({ admin_id: context.userId, member_id: data.userId, expires_at: new Date(Date.now() + 30 * 60 * 1000).toISOString() })
        .select("id,expires_at").single();
      if (sessionError || !session) {
        console.error("[admin] Support-session insert failed:", sessionError);
        return { ok: false, message: "The support-session record could not be created. Check that migration 0022 is applied and inspect the server log for the database error." };
      }
      sessionId = session.id;

      stage = "generating the one-time member sign-in link";
      const { data: link, error: linkError } = await db.auth.admin.generateLink({ type: "magiclink", email });
      const tokenHash = link?.properties?.hashed_token;
      if (linkError || !tokenHash) {
        console.error("[admin] Support magic-link generation failed:", linkError);
        await db.from("admin_support_sessions").update({ ended_at: new Date().toISOString() }).eq("id", session.id);
        return { ok: false, message: "Supabase could not create the member sign-in link. Inspect the server log for the Auth error." };
      }

      stage = "writing the support audit trail";
      const [actionResult, auditResult] = await Promise.all([
        db.from("admin_support_actions").insert({ session_id: session.id, admin_id: context.userId, member_id: data.userId, action: "session_started" }),
        db.from("admin_audit").insert({ actor_id: context.userId, action: "member_support_started", target: data.userId }),
      ]);
      if (actionResult.error || auditResult.error) {
        console.error("[admin] Support audit write failed:", { actionError: actionResult.error, auditError: auditResult.error });
        await db.from("admin_support_sessions").update({ ended_at: new Date().toISOString() }).eq("id", session.id);
        return { ok: false, message: "The support audit record could not be saved, so the session was closed. Inspect the server log." };
      }

      return {
        ok: true, sessionId: session.id, expiresAt: session.expires_at, tokenHash,
        message: "Member support session opened in a separate tab. It expires in 30 minutes.",
      };
    } catch (error) {
      console.error("[admin] Start member support failed:", { stage, sessionId, error });
      if (sessionId) {
        const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
        await db.from("admin_support_sessions").update({ ended_at: new Date().toISOString() }).eq("id", sessionId);
      }
      return {
        ok: false,
        message: stage === "admin authorization"
          ? "Admin authorization failed. Sign in again and retry."
          : `Member support could not start while ${stage}. Check the server log for details.`,
      };
    }
  });

export const validateMemberSupportSession = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ sessionId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const { data: session } = await db.from("admin_support_sessions").select("id,expires_at")
      .eq("id", data.sessionId).eq("member_id", context.userId)
      .is("ended_at", null).gt("expires_at", new Date().toISOString()).maybeSingle();
    return { active: Boolean(session), expiresAt: session?.expires_at ?? null };
  });

export const endMemberSupportFromTab = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ sessionId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const { data: session } = await db.from("admin_support_sessions").select("id,admin_id")
      .eq("id", data.sessionId).eq("member_id", context.userId)
      .is("ended_at", null).gt("expires_at", new Date().toISOString()).maybeSingle();
    if (!session) return { ok: false, message: "This support session is already closed or expired." };
    const { error } = await db.from("admin_support_sessions").update({ ended_at: new Date().toISOString() })
      .eq("id", session.id).is("ended_at", null);
    if (error) return { ok: false, message: "The support session could not be closed." };
    await db.from("admin_support_actions").insert({
      session_id: session.id, admin_id: session.admin_id, member_id: context.userId, action: "session_ended_by_member",
    });
    await db.from("admin_audit").insert({ actor_id: session.admin_id, action: "member_support_ended", target: context.userId });
    return { ok: true, message: "Support session ended." };
  });

export const endMemberSupport = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ sessionId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: allowed } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (!allowed) throw new Error("Forbidden");
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const { data: session } = await db.from("admin_support_sessions").select("id,member_id")
      .eq("id", data.sessionId).eq("admin_id", context.userId).is("ended_at", null).maybeSingle();
    if (!session) return { ok: false, message: "That support session is already closed or expired." };
    await db.from("admin_support_sessions").update({ ended_at: new Date().toISOString() }).eq("id", session.id);
    await db.from("admin_support_actions").insert({ session_id: session.id, admin_id: context.userId, member_id: session.member_id, action: "session_ended" });
    await db.from("admin_audit").insert({ actor_id: context.userId, action: "member_support_ended", target: session.member_id });
    return { ok: true, message: "Support session ended." };
  });

export const saveMemberSupportProfile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({
    sessionId: z.string().uuid(), userId: z.string().uuid(),
    name: z.string().trim().min(1).max(80),
    username: z.string().trim().toLowerCase().regex(/^[a-z0-9_]{3,20}$/),
    network: z.string().max(60).optional(),
  }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: allowed } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (!allowed || data.userId === context.userId) throw new Error("Forbidden");
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const { data: session } = await db.from("admin_support_sessions").select("id")
      .eq("id", data.sessionId).eq("admin_id", context.userId).eq("member_id", data.userId)
      .is("ended_at", null).gt("expires_at", new Date().toISOString()).maybeSingle();
    if (!session) return { ok: false, message: "Support session expired. Start a new session to continue." };
    const { error } = await db.from("profiles").update({
      display_name: data.name, username: data.username, preferred_network: data.network ?? "",
    }).eq("id", data.userId);
    if (error) return { ok: false, message: "The member profile could not be updated. Check whether the username is already in use." };
    await db.from("admin_support_actions").insert({
      session_id: session.id, admin_id: context.userId, member_id: data.userId,
      action: "profile_updated", details: { fields: ["display_name", "username", "preferred_network"] },
    });
    await db.from("admin_audit").insert({ actor_id: context.userId, action: "support_profile_updated", target: data.userId });
    return { ok: true, message: "Member profile updated through the audited support session." };
  });

export const anonymizeMemberAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ userId: z.string().uuid(), confirmation: z.string().min(3) }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: allowed } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (!allowed || data.userId === context.userId) throw new Error("Forbidden");
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const { data: activeSupport } = await db.from("admin_support_sessions").select("id")
      .eq("admin_id", context.userId).eq("member_id", data.userId)
      .is("ended_at", null).gt("expires_at", new Date().toISOString()).limit(1);
    if (activeSupport?.length) return { ok: false, message: "End the support session before deleting this account." };
    const [{ data: target }, { data: kyc }] = await Promise.all([
      db.from("profiles").select("id,username,email").eq("id", data.userId).maybeSingle(),
      db.from("kyc_submissions").select("document_ref,front_document_ref,selfie_document_ref,back_document_ref").eq("user_id", data.userId).maybeSingle(),
    ]);
    if (!target || !target.username || target.username !== data.confirmation)
      return { ok: false, message: "The confirmation username does not match this member." };
    const { data: authResult, error: authReadError } = await db.auth.admin.getUserById(data.userId);
    if (authReadError || !authResult.user) return { ok: false, message: "The member's login record could not be verified." };
    const oldUser = authResult.user;
    const tombstoneEmail = `deleted+${data.userId}@deleted.invalid`;
    const { error: banError } = await db.auth.admin.updateUserById(data.userId, {
      email: tombstoneEmail, phone: "", user_metadata: {}, ban_duration: "876000h",
    });
    if (banError) return { ok: false, message: "The login could not be disabled. No account data was changed." };
    const { data: result, error } = await context.supabase.rpc("admin_anonymize_member", { _user_id: data.userId });
    if (error || result !== "anonymized") {
      await db.auth.admin.updateUserById(data.userId, {
        email: oldUser.email ?? undefined, phone: oldUser.phone ?? "",
        user_metadata: oldUser.user_metadata ?? {}, ban_duration: "none",
      });
      const messages: Record<string, string> = {
        active_position: "This member still has an active or locked position. Resolve it before anonymising the account.",
        pending_deposit: "This member has a pending deposit. Resolve it before anonymising the account.",
        pending_withdrawal: "This member has a pending or approved withdrawal. Resolve it before anonymising the account.",
        not_found: "The member account was not found.",
        protected_admin: "Admin accounts cannot be deleted here.",
      };
      return { ok: false, message: messages[String(result)] ?? "Account anonymisation was blocked. The login change was rolled back." };
    }
    const { error: deleteAuthError } = await db.auth.admin.deleteUser(data.userId);
    const refs = [kyc?.document_ref, kyc?.front_document_ref, kyc?.selfie_document_ref, kyc?.back_document_ref]
      .filter((value): value is string => Boolean(value));
    const paths = [...new Set(refs)].filter(path => path.startsWith(`${data.userId}/`));
    if (paths.length) await db.storage.from("kyc-documents").remove(paths);
    await db.from("admin_support_sessions").update({ ended_at: new Date().toISOString() })
      .eq("member_id", data.userId).is("ended_at", null);
    return {
      ok: true,
      message: deleteAuthError
        ? "Personal data anonymised and login permanently disabled. The Supabase identity could not be fully removed, but financial and audit history was retained."
        : "Member login and authentication identity deleted. Personal data and KYC files removed; financial and audit history retained.",
    };
  });

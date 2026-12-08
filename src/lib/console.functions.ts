import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  asAdjustment,
  asAirdrop,
  asBadge,
  asCommission,
  asLedger,
  asPosition,
  asProfile,
  asTeamRequest,
  asTree,
  num,
  str,
} from "./console-mappers";
import { availableBalance } from "./balance";
import type { ConsoleRole, ConsoleSnapshot } from "./console-types";
import { recognitionBoardResult } from "./recognition";
import { kycReferenceSchema } from "./account-setup";

export const getConsoleSnapshot = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<ConsoleSnapshot> => {
    const { supabase, userId } = context;

    const [
      profile,
      roles,
      positions,
      deposits,
      withdrawals,
      commissions,
      badges,
      kyc,
      airdrops,
      summary,
      tree,
      leader,
      teamRequests,
      activeDirect,
      nominations,
      adjustments,
    ] = await Promise.all([
      supabase.from("profiles").select("*").eq("id", userId).maybeSingle(),
      supabase.from("user_roles").select("role").eq("user_id", userId),
      supabase
        .from("positions")
        .select("*")
        .eq("user_id", userId)
        .order("created_at", { ascending: false }),
      supabase
        .from("deposits")
        .select("*")
        .eq("user_id", userId)
        .order("created_at", { ascending: false }),
      supabase
        .from("withdrawals")
        .select("*")
        .eq("user_id", userId)
        .order("created_at", { ascending: false }),
      supabase
        .from("commissions")
        .select("*")
        .eq("user_id", userId)
        .order("created_at", { ascending: false }),
      supabase
        .from("user_badges")
        .select("*")
        .eq("user_id", userId)
        .order("awarded_at", { ascending: false }),
      supabase.from("kyc_submissions").select("status,review_reason").eq("user_id", userId).maybeSingle(),
      supabase
        .from("airdrops")
        .select("*")
        .eq("status", "live")
        .order("created_at", { ascending: false }),
      supabase.rpc("referral_summary"),
      supabase.rpc("referral_tree", { _max_depth: 100 }),
      supabase.rpc("my_leader"),
      supabase.rpc("my_team_requests"),
      supabase.rpc("my_active_direct_stakers"),
      supabase.from("alpha_nominations").select("*").order("created_at", { ascending: false }),
      supabase
        .from("wallet_adjustments")
        .select("*")
        .eq("user_id", userId)
        .order("created_at", { ascending: false }),
    ]);

    if (!profile.data) throw new Error("Your member profile could not be found.");

    const memberProfile = asProfile(profile.data);
    if (memberProfile.status === "banned")
      throw new Error("This account has been closed. Contact the Bitkern AI team.");
    if (memberProfile.status === "suspended")
      throw new Error("This account is currently suspended. Contact the Bitkern AI team.");

    const memberRoles = (roles.data ?? []).map((r) => str(r["role"])) as ConsoleRole[];
    const memberPositions = (positions.data ?? []).map(asPosition);
    const memberDeposits = (deposits.data ?? []).map(asLedger);
    const memberWithdrawals = (withdrawals.data ?? []).map(asLedger);
    const memberCommissions = (commissions.data ?? []).map(asCommission);
    const memberAdjustments = (adjustments.data ?? []).map(asAdjustment);

    return {
      profile: memberProfile,
      roles: memberRoles,
      isAdmin: memberRoles.includes("admin"),
      positions: memberPositions,
      deposits: memberDeposits,
      withdrawals: memberWithdrawals,
      commissions: memberCommissions,
      adjustments: memberAdjustments,
      balance: availableBalance({
        deposits: memberDeposits,
        withdrawals: memberWithdrawals,
        commissions: memberCommissions,
        positions: memberPositions,
        adjustments: memberAdjustments,
      }),
      badges: (badges.data ?? []).map(asBadge),
      kycStatus: kyc.error ? "unavailable" : kyc.data ? str(kyc.data["status"]) : "not_started",
      kycReviewReason: kyc.data?.review_reason ?? "",
      airdrops: (airdrops.data ?? []).map(asAirdrop),
      referral: {
        direct: num(summary.data?.[0]?.["direct_count"]),
        total: num(summary.data?.[0]?.["total_count"]),
        tree: (tree.data ?? []).map(asTree),
        status: summary.error || tree.error ? "unavailable" : "ready",
      },
      teamRequestsStatus: teamRequests.error ? "unavailable" : "ready",
      leader: leader.data?.[0]
        ? {
            name: str(leader.data[0]["leader_name"]) || "Member",
            username: str(leader.data[0]["leader_username"]),
          }
        : null,
      teamRequests: (teamRequests.data ?? []).map(asTeamRequest),
      activeDirectStakers: num(activeDirect.data),
      nominations: (nominations.data ?? []).map((n) => ({
        id: n.id,
        nomineeId: n.nominee_id,
        nominatedBy: n.nominated_by,
        reason: n.reason,
        status: n.status,
        createdAt: n.created_at,
        reviewNote: n.review_note ?? "",
      })),
    };
  });

export const updateMemberProfile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (input: {
      displayName?: string;
      preferredNetwork?: string;
      walletAddress?: string;
      leaderboardVisible?: boolean;
    }) => input,
  )
  .handler(async ({ data, context }) => {
    const displayName = str(data.displayName).trim().slice(0, 80);
    const preferredNetwork = str(data.preferredNetwork).trim().slice(0, 60);
    const walletAddress = str(data.walletAddress).trim().slice(0, 120);

    const patch: {
      display_name?: string;
      preferred_network?: string;
      wallet_address?: string;
      leaderboard_visible?: boolean;
    } = {};
    if (typeof data.leaderboardVisible === "boolean")
      patch.leaderboard_visible = data.leaderboardVisible;
    if (displayName) patch.display_name = displayName;
    if (preferredNetwork) patch.preferred_network = preferredNetwork;
    if (walletAddress) patch.wallet_address = walletAddress;
    if (!Object.keys(patch).length) return { saved: false, message: "Nothing to save." };

    const { error } = await context.supabase
      .from("profiles")
      .update(patch)
      .eq("id", context.userId);
    if (error)
      return { saved: false, message: "We couldn't save those details. Please try again." };
    return { saved: true, message: "Your details are saved." };
  });

export const joinUnderReferral = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { username: string }) => input)
  .handler(async ({ data, context }) => {
    const username = str(data.username).trim().replace(/^@/, "").toLowerCase();
    if (!/^[a-z0-9_]{3,20}$/.test(username)) return { joined: false, message: "Enter a valid member username." };

    const { data: applied, error } = await context.supabase.rpc("apply_referral_username", {
      _username: username,
    });
    if (error) return { joined: false, message: "We couldn't check that username. Please try again." };
    if (!applied)
      return {
        joined: false,
        message: "That username doesn't match an active member, or your referral is already set.",
      };
    return { joined: true, message: "Your referral has been recorded." };
  });

export const submitIdentity = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => kycReferenceSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { data: result, error } = await context.supabase.rpc("submit_kyc", { _front_document_ref: data.frontDocumentRef, _selfie_document_ref: data.selfieDocumentRef });
    return {
      ok: !error && result === "submitted",
      message: error ? "Identity submission is unavailable. Please contact the Bitkern team." : result === "submitted" ? "Your document is submitted for review." : result === "already_submitted" ? "Your identity is already verified or awaiting review." : "We couldn't submit that document. Please try again.",
    };
  });

const teamMessages: Record<string, string> = {
  member_required: "Only eligible active members can join a leader.",
  cycle: "A leader cannot join their own downline.",
  nano_required: "This member cannot be placed in that downline.",
  alpha_required: "Any active Nano or Alpha member can be selected as a leader.",
  requested: "Your request is with the leader. You'll see it here once they answer.",
  invited: "Invitation sent. The member accepts it from their console.",
  accepted: "Done — the team link is now active.",
  declined: "The request was declined and removed.",
  already_in_team: "That member is already part of a team.",
  leader_not_found: "No leader uses that username. Check the spelling and try again.",
  member_not_found: "No member uses that username. Check the spelling and try again.",
  cannot_join_self: "You can't join your own team.",
  cannot_invite_self: "You can't invite yourself.",
  request_pending: "There's already a pending request for this member.",
  member_in_team: "That member is already part of a team.",
  not_found: "That request is no longer pending.",
  not_allowed: "Only the other party can answer this request.",
};

const teamMessage = (code: unknown) =>
  teamMessages[str(code)] ?? "We couldn't continue right now. Please try again.";

export const applyToTeam = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { leaderUsername: string }) => input)
  .handler(async ({ data, context }) => {
    const username = str(data.leaderUsername).trim();
    if (username.length < 3) return { ok: false, message: "Enter the leader's username." };
    const { data: result, error } = await context.supabase.rpc("request_team", {
      _leader_username: username,
    });
    if (error) return { ok: false, message: "We couldn't send that request. Please try again." };
    if (result === "requested") { try { await (await import("./email.server")).deliverQueuedEmails(10); } catch (error) { console.error("[email] Team application notification deferred", error); } }
    return { ok: result === "requested", message: teamMessage(result) };
  });

export const inviteToTeam = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { memberUsername: string }) => input)
  .handler(async ({ data, context }) => {
    const username = str(data.memberUsername).trim();
    if (username.length < 3) return { ok: false, message: "Enter the member's username." };
    const { data: result, error } = await context.supabase.rpc("invite_team_member", {
      _member_username: username,
    });
    if (error) return { ok: false, message: "We couldn't send that invitation. Please try again." };
    if (result === "invited") { try { await (await import("./email.server")).deliverQueuedEmails(10); } catch (error) { console.error("[email] Team invitation notification deferred", error); } }
    return { ok: result === "invited", message: teamMessage(result) };
  });

export const answerTeamRequest = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string; accept: boolean }) => input)
  .handler(async ({ data, context }) => {
    const { data: result, error } = await context.supabase.rpc("respond_team_request", {
      _id: str(data.id),
      _accept: data.accept === true,
    });
    if (error) return { ok: false, message: "We couldn't save that answer. Please try again." };
    const ok = result === "accepted" || result === "declined";
    if (result === "accepted" || result === "declined") { try { await (await import("./email.server")).deliverQueuedEmails(10); } catch (error) { console.error("[email] Team response notification deferred", error); } }
    return { ok, message: teamMessage(result) };
  });

export const cancelTeamApplication = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string }) => input)
  .handler(async ({ data, context }) => {
    const { data: result, error } = await context.supabase.rpc("cancel_team_application", {
      _id: str(data.id),
    });
    if (error)
      return { ok: false, message: "We couldn't cancel that request. Please try again." };
    return {
      ok: result === "cancelled",
      message:
        result === "cancelled"
          ? "Your request has been cancelled."
          : result === "not_found"
            ? "That request is no longer pending."
            : "We couldn't cancel that request. Please try again.",
    };
  });

export const nominateAlpha = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { username: string; reason: string }) => input)
  .handler(async ({ data, context }) => {
    const { data: result, error } = await context.supabase.rpc("nominate_alpha", {
      _username: str(data.username).trim(),
      _reason: str(data.reason).trim(),
    });
    const messages: Record<string, string> = {
      nominated: "Nomination sent to the admin team.",
      alpha_required: "Only Alpha leaders can nominate.",
      nano_required: "Enter the username of a Nano user.",
      reason_required: "Add a reason of at least 10 characters.",
      already_pending: "That user already has a pending nomination.",
    };
    return {
      ok: !error && result === "nominated",
      message: error
        ? "We couldn't send the nomination."
        : (messages[str(result)] ?? "We couldn't continue."),
    };
  });

export const getRecognitionBoard = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase.rpc("recognition_board");
    return recognitionBoardResult(
      (data ?? []).map((r) => ({
        id: r.member_id,
        username: r.username,
        name: r.member_name,
        tier: r.tier,
        badges: num(r.badge_count),
      })),
      error,
    );
  });

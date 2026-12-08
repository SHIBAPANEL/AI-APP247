import { createServerFn } from "@tanstack/react-start";
import { queryOptions } from "@tanstack/react-query";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { leadershipMessages, parseLeadership } from "./leadership";

export type AlphaLoyaltyProgress = { days90: number; days180: number; days365: number };
export type AlphaLoyaltyClaim = { alphaId: string; milestoneDays: number; qualifiedCount: number; commissionId: string; status: string; amount: number; asset: string; createdAt: string };

export const getLeadership = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const [workspace, loyalty, claims] = await Promise.all([
      context.supabase.rpc("leadership_workspace"),
      context.supabase.rpc("admin_alpha_loyalty_progress"),
      context.supabase.rpc("admin_alpha_loyalty_claims"),
    ]);
    const error = workspace.error ?? loyalty.error ?? claims.error;
    return {
      members: workspace.error ? [] : parseLeadership(workspace.data),
      loyalty: loyalty.error ? {} : Object.fromEntries(
        (loyalty.data ?? []).map((row) => [String(row.alpha_id), {
          days90: Number(row.qualified_90_days ?? 0),
          days180: Number(row.qualified_180_days ?? 0),
          days365: Number(row.qualified_365_days ?? 0),
        } satisfies AlphaLoyaltyProgress]),
      ) as Record<string, AlphaLoyaltyProgress>,
      loyaltyClaims: (claims.data ?? []).map((row): AlphaLoyaltyClaim => ({ alphaId: String(row.alpha_id), milestoneDays: Number(row.milestone_days), qualifiedCount: Number(row.qualified_count), commissionId: String(row.commission_id), status: String(row.commission_status), amount: Number(row.amount), asset: String(row.asset), createdAt: String(row.created_at) })),
      status: error ? (error.code === "PGRST202" ? "setup_required" as const : "unavailable" as const) : "ready" as const,
    };
  });

export const leadershipOptions = queryOptions({ queryKey: ["leadership"], queryFn: () => getLeadership() });

export const assignDownline = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { memberId: string; leaderId: string; reason: string }) => data)
  .handler(async ({ data, context }) => {
    const result = await context.supabase.rpc("admin_assign_downline", {
      _member: data.memberId, _leader: data.leaderId, _reason: data.reason,
    });
    return { ok: !result.error && result.data === "assigned", message: result.error ?
      "We couldn't update this placement. Check your access and try again." :
      leadershipMessages[String(result.data)] ?? "We couldn't update this team." };
  });

export const recordReviewedAward = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { alphaId: string; category: string; amount: number; asset: string; reason: string }) => data)
  .handler(async ({ data, context }) => {
    const result = await context.supabase.rpc("admin_reviewed_award", {
      _alpha: data.alphaId, _category: data.category, _amount: data.amount, _asset: data.asset, _reason: data.reason,
    });
    return { ok: !result.error && result.data === "recorded", message: result.data === "recorded" ? "Reviewed award recorded as pending; no funds moved." : "Check the Alpha, amount, asset and reason (at least ten characters)." };
  });

export const recordAlphaLoyaltyAward = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { alphaId: string; milestoneDays: number; asset: string; reason: string }) => data)
  .handler(async ({ data, context }) => {
    const asset = data.asset.trim().toUpperCase(), reason = data.reason.trim();
    if (!/^[A-Z0-9]{2,12}$/.test(asset) || reason.length < 10 || reason.length > 1000) return { ok: false, message: "Choose a valid asset and provide a reason of 10–1,000 characters." };
    const { data: result, error } = await context.supabase.rpc("admin_record_alpha_loyalty_award", { _alpha: data.alphaId, _milestone_days: data.milestoneDays, _asset: asset, _reason: reason });
    const messages: Record<string,string> = { recorded:"Loyalty award recorded as pending review. No funds moved.", not_qualified:"This Alpha has not reached 100 qualifying completed direct stakers for that milestone.", already_claimed:"This milestone has already been claimed for this Alpha.", active_alpha_required:"Only an active Alpha can receive a loyalty award.", invalid_milestone:"Choose a valid loyalty milestone.", invalid_asset:"Enter a valid payout asset symbol.", reason_required:"Provide a reason of at least ten characters." };
    return { ok: !error && result === "recorded", message: error ? "The loyalty claim could not be recorded. Refresh and try again." : (messages[String(result)] ?? "The loyalty claim could not be recorded.") };
  });

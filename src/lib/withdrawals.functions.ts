import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { withdrawalSchema, withdrawalReviewSchema, withdrawalMessage, type WithdrawalRecord } from "./withdrawals";

export const getWithdrawalWorkspace = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const result = await context.supabase.rpc("my_withdrawal_balance");
  const value = result.data as { available?: number; eligible?: boolean } | null;
  return { ready: !result.error, available: Number(value?.available ?? 0), eligible: value?.eligible === true };
});
export const requestWithdrawal = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).inputValidator((input: unknown) => withdrawalSchema.parse(input)).handler(async ({ data, context }) => {
  const result = await context.supabase.rpc("request_earnings_withdrawal", { _id: data.id, _amount: data.amount, _network: data.network, _address: data.address });
  return { ok: !result.error && ["requested", "already_submitted"].includes(result.data ?? ""), message: withdrawalMessage(result.error ? "unavailable" : result.data ?? "") };
});
export const getAdminWithdrawals = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const role = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
  if (role.error || !role.data) throw new Error("Forbidden");
  const result = await context.supabase.from("withdrawals").select("*").order("created_at", { ascending: false });
  return { ready: !result.error, rows: (result.data ?? []).map(w => ({ ...w, amount: Number(w.amount) })) as WithdrawalRecord[] };
});
export const reviewWithdrawal = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).inputValidator((input: unknown) => withdrawalReviewSchema.parse(input)).handler(async ({ data, context }) => {
  const result = await context.supabase.rpc("admin_review_withdrawal", { _id: data.id, _action: data.action, _reason: data.reason, _reference: data.reference });
  return { ok: !result.error && ["approved", "paid", "rejected"].includes(result.data ?? ""), message: withdrawalMessage(result.error ? "unavailable" : result.data ?? "") };
});
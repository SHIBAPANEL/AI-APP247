import { z } from "zod";
export const stakingSchema = z.object({ id: z.string().uuid(), slug: z.string().regex(/^[a-z0-9-]+$/), amount: z.number().finite().positive().max(2000000).refine(v => Math.abs(v * 100 - Math.round(v * 100)) < 0.000001, "Use at most two decimal places."), mode: z.enum(["simple", "compound"]), trial: z.boolean() }).strict();
export const reserveSchema = z.object({ amount: z.number().finite().positive().max(1000000000), reference: z.string().trim().min(3).max(100), confirmed: z.literal(true) }).strict();
export const subscriptionSchema = z.object({ id: z.string().uuid() }).strict();
export type SubscriptionPeriod = { startsAt: string; endsAt: string };
export type StakingWorkspace = { ready: boolean; wallet: number; eligible: boolean; trialClaimed: boolean; plans: { slug: string; name: string; min: number; max: number; lockDays: number; fee: number; rate: number; trialDays: number; enabled: boolean }[]; positions: { id: string; rate: number; nextCycle: string | null; earned: number; subscriptionUntil: string | null; trialUntil: string | null; maturesAt: string | null; status: string; progress?: { periods: SubscriptionPeriod[]; lastCreditedAt: string | null } }[] };
export const stakingMessage = (code: string) => ({ activated: "Bot activated. Your allocation is locked and reward cycles have started.", renewed: "Subscription renewed for 30 days. Rewards resume from today.", extended: "Bot subscription extended by 30 days.", fully_covered: "This stake is already covered until its maturity date.", insufficient_wallet: "Your wallet does not cover this allocation and subscription fee.", reserve_required: "The company reward reserve needs funding before this bot can start.", not_eligible: "An active team and approved identity are required.", trial_used: "Your account has already used its one bot trial.", plan_unavailable: "This bot is unavailable.", invalid_amount: "Enter an amount within this bot's allocation range.", already_activated: "This activation has already been recorded.", not_found: "Position not found.", subscription_active: "Your subscription is still active.", matured: "This position has reached its term.", funded: "Verified company reserve funding recorded.", duplicate_reference: "This reserve reference has already been recorded." }[code] ?? "Staking is unavailable. Complete the staking setup or retry.");
export const rewardAmount = (principal: number, rate: number, coveredDays: number) => Math.round(principal * rate * coveredDays * 1e8) / 1e8;
/** Display-only estimate since the last processed cycle; never a spendable ledger balance. */
export function dailyEarningsProgress(input: { principal: number; rate: number; startedAt: string | null; maturesAt: string | null; lastCreditedAt: string | null; periods: SubscriptionPeriod[] }, now: number) {
 const start = Date.parse(input.lastCreditedAt ?? input.startedAt ?? "");
 const end = Math.min(now, Date.parse(input.maturesAt ?? ""));
 if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return { amount: 0, coveredDays: 0 };
 const intervals = input.periods.map(p => ({ start: Math.max(start, Date.parse(p.startsAt)), end: Math.min(end, Date.parse(p.endsAt)) }))
  .filter(p => Number.isFinite(p.start) && Number.isFinite(p.end) && p.end > p.start).sort((a,b) => a.start - b.start);
 let covered = 0, cursor = start;
 for (const interval of intervals) { covered += Math.max(0, interval.end - Math.max(interval.start,cursor)); cursor = Math.max(cursor,interval.end); }
 const coveredDays = covered / 86400000;
 return { amount: rewardAmount(input.principal, input.rate, coveredDays), coveredDays };
}
export const SUBSCRIPTION_REMINDER_DAYS = 3;
export type SubscriptionState = "none" | "active" | "ending_soon" | "ended" | "covered_to_maturity";
/** Subscription state for one stake; "covered_to_maturity" means no further extension is possible. */
export function subscriptionState(until: string | null | undefined, maturesAt: string | null | undefined, now = Date.now()): SubscriptionState {
  if (!until) return "none";
  const end = Date.parse(until);
  if (maturesAt && end >= Date.parse(maturesAt)) return "covered_to_maturity";
  if (end <= now) return "ended";
  return end - now <= SUBSCRIPTION_REMINDER_DAYS * 86400000 ? "ending_soon" : "active";
}

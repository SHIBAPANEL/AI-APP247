import type { Plan } from "./site-data";

// Subscription-fee offer only; this policy never activates a bot or moves funds.
const trialDays: Readonly<Record<string, number>> = {
  "nexus-dual-net": 30,
  "omnichain-multi": 14,
  "apex-synergy": 14,
  "delta-whale": 14,
};

export const botTrialDays = (plan: Pick<Plan, "slug">): number => trialDays[plan.slug] ?? 0;

export function trialOfferDays(
  plan: Pick<Plan, "slug">,
  account: { newSignup: boolean; trialClaimed: boolean },
): number {
  return account.newSignup && !account.trialClaimed ? botTrialDays(plan) : 0;
}

export function botSubscriptionTerms(plan: Pick<Plan, "slug" | "lockDays" | "monthlyFee">) {
  return {
    trialDays: botTrialDays(plan),
    principalLockDays: plan.lockDays,
    monthlyFeeAfterTrial: plan.monthlyFee,
    automaticEnrollment: false,
    automaticCharge: false,
  } as const;
}
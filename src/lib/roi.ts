import type { Plan } from "./site-data";
import type { RewardMode } from "./bot-selection";
import { rewardCycleDays } from "./bot-selection";

// Proposed daily staker percentages from the source documents. These are
// unapproved draft configuration values, never verified or guaranteed rates.
export const proposedDailyRate: Record<string, number> = {
  "nexus-dual-net": 0.01,
  "omnichain-multi": 0.02,
  "apex-synergy": 0.04,
  "delta-whale": 0.07,
};

export const proposedCompoundModifier: Record<string, number> = {
  "nexus-dual-net": 0.005,
  "omnichain-multi": 0.005,
  "apex-synergy": 0.01,
  "delta-whale": 0.01,
};

export const planDailyRate = (plan: Pick<Plan, "slug">) => proposedDailyRate[plan.slug] ?? 0;
export const planCompoundModifier = (plan: Pick<Plan, "slug">) =>
  proposedCompoundModifier[plan.slug] ?? 0;

export type RoiProjection = {
  cycles: number;
  cycleDays: number;
  horizonDays: number;
  effectiveDailyRate: number;
  projectedRewards: number;
  projectedTotal: number;
};

/**
 * Projected rewards over the plan's principal term, using the proposed draft
 * rates. Simple mode pays a flat daily rate on the locked allocation; compound
 * mode credits earnings every 30 days without reinvestment. This is a projection only —
 * rewards vary and are never guaranteed.
 */
export function projectRewards(
  plan: Pick<Plan, "slug" | "lockDays">,
  amount: number,
  mode: RewardMode,
): RoiProjection {
  const cycleDays = rewardCycleDays(mode);
  const cycles = Math.floor(plan.lockDays / cycleDays);
  const baseRate = planDailyRate(plan);
  const effectiveDailyRate = baseRate;
  const dailyReward = amount * effectiveDailyRate;
  const projectedRewards = dailyReward * plan.lockDays;
  return {
    cycles,
    cycleDays,
    horizonDays: plan.lockDays,
    effectiveDailyRate,
    projectedRewards,
    projectedTotal: amount + projectedRewards,
  };
}

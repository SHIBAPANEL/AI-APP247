import type { Plan } from "./site-data";

export type RewardMode = "simple" | "compound";
export const rewardCycleDays = (mode: RewardMode) => mode === "simple" ? 7 : 30;

export function allocationError(plan: Pick<Plan, "min" | "max">, input: string): string | null {
  const amount = Number(input);
  if (!input.trim() || !Number.isFinite(amount) || amount <= 0) return "Enter an allocation amount.";
  if (amount < plan.min || amount > plan.max) return `Enter an amount between $${plan.min.toLocaleString("en-US")} and $${plan.max.toLocaleString("en-US")}.`;
  if (Math.abs(amount * 100 - Math.round(amount * 100)) > 0.000001) return "Use no more than two decimal places.";
  return null;
}

export const canActivateBot = (options: { acceptedTeam: boolean; approvedPlan: boolean; verifiedFunding: boolean; operationsEnabled: boolean }) =>
  options.acceptedTeam && options.approvedPlan && options.verifiedFunding && options.operationsEnabled;
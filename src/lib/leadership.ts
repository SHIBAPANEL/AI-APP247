export type LeadershipMember = {
  id: string;
  name: string;
  username: string;
  role: "nano" | "alpha";
  leaderId: string | null;
  joinedAt: string;
  status: string;
  rate: number | null;
  activeStaker: boolean;
};

export const canPlaceNano = (member: LeadershipMember, leader: LeadershipMember) =>
  member.status === "active" && leader.status === "active" && member.id !== leader.id;

export function descendants(members: LeadershipMember[], root: string): LeadershipMember[] {
  const found: LeadershipMember[] = [], seen = new Set([root]), queue = [root];
  while (queue.length) {
    const parent = queue.shift();
    for (const m of members) if (m.leaderId === parent && !seen.has(m.id)) {
      seen.add(m.id); found.push(m); queue.push(m.id);
    }
  }
  return found;
}
export const canPlaceMember = (members: LeadershipMember[], member: LeadershipMember, leader: LeadershipMember) =>
  canPlaceNano(member, leader) && !descendants(members, member.id).some(m => m.id === leader.id);
export const directReferralRate = (recipient: "nano" | "alpha") => recipient === "alpha" ? 10 : 5;
export const directDepositBonus = (amount: number, recipient: "nano" | "alpha") =>
  depositCommission(amount, directReferralRate(recipient));
// The tier is the referral-edge snapshot, not the referrer's current role.
export const firstDepositBonus = (amount: number, first: boolean, referralTier: "nano" | "alpha") =>
  referralTier === "nano" ? directDepositBonus(amount, "nano") : first ? directDepositBonus(amount, "alpha") : 0;
export const lineageRate = (stakers: number) => stakers < 1 ? 0 : Math.min(10, Math.floor(stakers / 20) + 1);
export const milestoneTargets = [{ members: 50, award: 100 }, { members: 100, award: 250 }, { members: 500, award: 2000 }, { members: 1000, award: 5000 }];
export const loyaltyTargets = [{ days: 90, award: 1000 }, { days: 180, award: 3000 }, { days: 365, award: 10000 }];
export const commissionLabel = (category?: string) => ({ direct_deposit: "Direct referral deposit", direct_first_deposit: "Initial direct deposit bonus", lineage: "Lineage", milestone: "Milestone", loyalty: "Loyalty", marketing: "Marketing", qualitative: "Reviewed award", legacy: "Historical commission" })[category ?? "legacy"] ?? "Historical commission";

export const validCommissionRate = (rate: number) => Number.isFinite(rate) && rate >= 0 && rate <= 100;
export const depositCommission = (amount: number, rate: number | null) =>
  rate !== null && validCommissionRate(rate) && Number.isFinite(amount) && amount > 0
    ? Math.round(amount * rate / 100 * 1e8) / 1e8 : 0;

export function parseLeadership(value: unknown): LeadershipMember[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((row: unknown) => {
    if (!row || typeof row !== "object") return [];
    const r = row as Record<string, unknown>;
    if (typeof r["id"] !== "string" || (r["role"] !== "nano" && r["role"] !== "alpha")) return [];
    return [{ id: r["id"], name: String(r["name"] ?? "Member"), username: String(r["username"] ?? ""),
      role: r["role"], leaderId: typeof r["leaderId"] === "string" ? r["leaderId"] : null,
      joinedAt: String(r["joinedAt"] ?? ""), status: String(r["status"] ?? "active"),
      rate: typeof r["rate"] === "number" ? r["rate"] : null, activeStaker: r["activeStaker"] === true }];
  });
}

export const leadershipMessages: Record<string, string> = {
  assigned: "Team placement updated immediately.",
  saved: "Commission rate saved for future confirmed deposits.",
  unchanged: "This user already belongs to that Alpha.",
  member_required: "Choose a Nano or Alpha user.",
  active_member_required: "Reinstate this user before assigning them.",
  cycle: "A leader cannot be placed under their own downline.",
  nano_required: "This member cannot be placed in that downline.",
  active_alpha_required: "Choose an active leader.",
  active_nano_required: "Reinstate this Nano before assigning them.",
  reason_required: "Add a reason of at least three characters.",
  bad_rate: "Enter a percentage between 0 and 100.",
};
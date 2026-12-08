import type {
  ConsoleAdjustment,
  ConsoleAirdrop,
  ConsoleBadge,
  ConsoleCommission,
  ConsoleLedger,
  ConsolePosition,
  ConsoleProfile,
  ConsoleTeamRequest,
  ConsoleTreeNode,
} from "./console-types";

export type Row = Record<string, unknown>;

export const str = (v: unknown) => (v == null ? "" : String(v));
export const num = (v: unknown) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};
export const iso = (v: unknown) => (v == null ? null : String(v));

export const asProfile = (r: Row): ConsoleProfile => ({
  id: str(r["id"]),
  displayName: str(r["display_name"]) || "Member",
  username: str(r["username"]),
  referralCode: str(r["referral_code"]),
  preferredNetwork: str(r["preferred_network"]),
  walletAddress: str(r["wallet_address"]),
  referredBy: r["referred_by"] == null ? null : str(r["referred_by"]),
  joinedAt: str(r["created_at"]),
  leaderboardVisible: r["leaderboard_visible"] === true,
  status: str(r["status"]) || "active",
});

export const asAdjustment = (r: Row): ConsoleAdjustment => ({
  id: str(r["id"]),
  direction: r["direction"] === "debit" ? "debit" : "credit",
  amount: num(r["amount"]),
  asset: str(r["asset"]) || "USDT",
  reason: str(r["reason"]),
  createdAt: str(r["created_at"]),
});

export const asPosition = (r: Row): ConsolePosition => ({
  id: str(r["id"]),
  planSlug: str(r["plan_slug"]),
  planName: str(r["plan_name"]),
  asset: str(r["asset"]),
  network: str(r["network"]),
  amount: num(r["amount"]),
  mode: r["mode"] === "compound" ? "compound" : "simple",
  status: str(r["status"]),
  lockDays: num(r["lock_days"]),
  startedAt: iso(r["started_at"]),
  maturesAt: iso(r["matures_at"]),
  principalReleasedAt: iso(r["principal_released_at"]),
  createdAt: str(r["created_at"]),
});

export const asLedger = (r: Row): ConsoleLedger => ({
  id: str(r["id"]),
  asset: str(r["asset"]),
  network: str(r["network"]),
  amount: num(r["amount"]),
  status: str(r["status"]),
  detail: str(r["reference"] ?? (r["address"] ? r["id"] : "")),
  createdAt: str(r["created_at"]),
  reviewedAt: iso(r["reviewed_at"]),
  reviewReason: str(r["review_reason"]),
});

export const asCommission = (r: Row): ConsoleCommission => ({
  id: str(r["id"]),
  depositId: iso(r["deposit_id"]),
  rate: r["rate_snapshot"] == null ? null : num(r["rate_snapshot"]),
  category: str(r["category"]) || "legacy",
  reason: str(r["award_reason"]),
  level: num(r["level"]),
  amount: num(r["amount"]),
  asset: str(r["asset"]),
  status: str(r["status"]),
  createdAt: str(r["created_at"]),
});

export const asBadge = (r: Row): ConsoleBadge => ({
  key: str(r["badge_key"]),
  name: str(r["badge_name"]),
  awardedAt: str(r["awarded_at"]),
});

export const asAirdrop = (r: Row): ConsoleAirdrop => ({
  id: str(r["id"]),
  title: str(r["title"]),
  description: str(r["description"]),
  asset: str(r["asset"]),
  amount: num(r["amount"]),
  status: str(r["status"]),
  startsAt: iso(r["starts_at"]),
  endsAt: iso(r["ends_at"]),
});

export const asTree = (r: Row): ConsoleTreeNode => ({
  id: str(r["member_id"]),
  name: str(r["member_name"]) || "Member",
  code: str(r["code"]),
  depth: num(r["depth"]),
  joinedAt: str(r["joined_at"]),
});

export const asTeamRequest = (r: Row): ConsoleTeamRequest => ({
  id: str(r["id"]),
  direction: r["direction"] === "invite" ? "invite" : "apply",
  status: str(r["status"]),
  otherName: str(r["other_name"]) || "Member",
  otherUsername: str(r["other_username"]),
  awaitsMe: r["awaits_me"] === true,
  createdAt: str(r["created_at"]),
});

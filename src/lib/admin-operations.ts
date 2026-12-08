import { z } from "zod";
import type { ConsolePosition } from "./console-types";
import { rewardCycleDays } from "./bot-selection";

export const identityReviewSchema = z.object({
  userId: z.string().uuid(),
  status: z.enum(["approved", "rejected", "under_review"]),
  reason: z.string().trim().min(3).max(1000),
  expectedSubmittedAt: z.string().datetime({ offset: true }),
}).strict();
export const identityReviewPending = (status: string) => ["submitted", "under_review"].includes(status);
export function nextRewardCycle(position: Pick<ConsolePosition, "status" | "mode" | "startedAt" | "maturesAt">, now: Date) {
  if (!["active", "locked"].includes(position.status) || !position.startedAt) return null;
  const start = Date.parse(position.startedAt);
  if (!Number.isFinite(start) || start > now.getTime()) return null;
  const cycle = rewardCycleDays(position.mode) * 86400000;
  const next = start + (Math.floor((now.getTime() - start) / cycle) + 1) * cycle;
  const end = position.maturesAt ? Date.parse(position.maturesAt) : NaN;
  if (Number.isFinite(end) && next > end) return null;
  return new Date(next).toISOString();
}
export function recognitionCandidates(members: { id: string; role: string; leaderboardVisible?: boolean; username: string; name: string }[], badges: { userId: string }[]) {
  return members.filter(m => m.role !== "admin" && m.leaderboardVisible).map(m => ({ ...m, badges: badges.filter(b => b.userId === m.id).length })).filter(m => m.badges > 0);
}
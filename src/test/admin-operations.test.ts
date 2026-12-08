import { describe, expect, it } from "vitest";
import { identityReviewSchema, nextRewardCycle, recognitionCandidates } from "@/lib/admin-operations";
describe("admin operation rules", () => {
 it("requires a reason and the exact submitted version for identity decisions", () => {
  const input = { userId: "00000000-0000-0000-0000-000000000001", status: "approved", reason: "Document checked", expectedSubmittedAt: "2026-11-01T00:00:00Z" };
  expect(identityReviewSchema.safeParse(input).success).toBe(true);
  expect(identityReviewSchema.safeParse({ ...input, reason: "" }).success).toBe(false);
  expect(identityReviewSchema.safeParse({ ...input, expectedSubmittedAt: undefined }).success).toBe(false);
 });
 it("shows the next seven-day simple reward window without releasing principal", () => {
  expect(nextRewardCycle({ status: "locked", mode: "simple", startedAt: "2026-11-01T00:00:00Z", maturesAt: "2027-10-27T00:00:00Z" }, new Date("2026-11-07T00:00:00Z"))).toBe("2026-11-08T00:00:00.000Z");
 });
 it("uses a thirty-day compound reward window", () => {
  expect(nextRewardCycle({ status: "active", mode: "compound", startedAt: "2026-11-01T00:00:00Z", maturesAt: null }, new Date("2026-11-07T00:00:00Z"))).toBe("2026-12-01T00:00:00.000Z");
 });
 it("does not schedule unstarted, completed or post-maturity reward windows", () => {
  const p = { status: "pending", mode: "simple" as const, startedAt: null, maturesAt: null };
  expect(nextRewardCycle(p, new Date("2026-11-07"))).toBe(null);
  expect(nextRewardCycle({ ...p, status: "completed", startedAt: "2026-11-01" }, new Date("2026-11-07"))).toBe(null);
  expect(nextRewardCycle({ ...p, status: "active", startedAt: "2026-11-01", maturesAt: "2026-11-05" }, new Date("2026-11-07"))).toBe(null);
 });
 it("includes only opted-in non-admin users with awarded badges", () => {
  const members = [{ id: "1", name: "One", username: "one", role: "nano", leaderboardVisible: true }, { id: "2", name: "Two", username: "two", role: "alpha", leaderboardVisible: false }, { id: "3", name: "Admin", username: "admin", role: "admin", leaderboardVisible: true }, { id: "4", name: "Four", username: "four", role: "nano", leaderboardVisible: true }];
  expect(recognitionCandidates(members, [{ userId: "1" }, { userId: "2" }, { userId: "3" }]).map(m => m.id)).toEqual(["1"]);
 });
});
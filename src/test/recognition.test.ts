import { describe, expect, it } from "vitest";
import {
  canBuildTeam,
  canNominateAlpha,
  canReviewNomination,
  badgeProgress,
  rankBoard,
  personalBadges,
  recognitionBoardResult,
} from "@/lib/recognition";
import { parseCatalog, defaultCatalog } from "@/lib/configuration";

describe("leadership permissions", () => {
  it("Nano users cannot build teams", () => expect(canBuildTeam(["nano"])).toBe(false));
  it("Alpha users can build teams", () => expect(canBuildTeam(["alpha"])).toBe(true));
  it("only Alpha users can nominate", () => {
    expect(canNominateAlpha(["nano"])).toBe(false);
    expect(canNominateAlpha(["admin"])).toBe(false);
    expect(canNominateAlpha(["alpha"])).toBe(true);
  });
  it("only admins review nominations", () => {
    expect(canReviewNomination(["alpha"])).toBe(false);
    expect(canReviewNomination(["nano"])).toBe(false);
    expect(canReviewNomination(["admin"])).toBe(true);
  });
  it("nomination does not grant Alpha permissions", () =>
    expect(canBuildTeam(["nano"])).toBe(false));
});
describe("recognition and configuration", () => {
  it("reports a missing leaderboard service without pretending it is an empty board", () => {
    expect(recognitionBoardResult([], { code: "PGRST202" })).toEqual({
      entries: [], status: "setup_required",
    });
  });
  it("keeps failed leaderboard reads separate from successful empty results", () => {
    expect(recognitionBoardResult([], { code: "42501" }).status).toBe("unavailable");
    expect(recognitionBoardResult([], null)).toEqual({ entries: [], status: "ready" });
  });
  it("every new user starts with exactly one Welcome badge at their join date", () => {
    expect(personalBadges([], "2026-10-25T05:05:00Z")).toEqual([
      { key: "welcome", name: "Welcome", awardedAt: "2026-10-25T05:05:00Z" },
    ]);
  });
  it("preserves earned awards without duplicating the universal Welcome badge", () => {
    const award = { key: "rising-star", name: "Rising Star", awardedAt: "2026-10-25" };
    expect(personalBadges([
      { key: "welcome", name: "Welcome", awardedAt: "2026-10-24" }, award,
    ], "2026-10-24")).toEqual([
      { key: "welcome", name: "Welcome", awardedAt: "2026-10-24" }, award,
    ]);
  });
  it("20 active direct stakers reaches Rising Star progress", () => {
    expect(badgeProgress(19, 20)).toBe(95);
    expect(badgeProgress(20, 20)).toBe(100);
  });
  it("ranks by awarded badge count, giving ties the same rank", () =>
    expect(
      rankBoard([
        { id: "a", username: "a", name: "A", tier: "nano", badges: 1 },
        { id: "b", username: "b", name: "B", tier: "alpha", badges: 3 },
        { id: "c", username: "c", name: "C", tier: "nano", badges: 3 },
      ]).map((r) => [r.id, r.rank]),
    ).toEqual([
      ["b", 1],
      ["c", 1],
      ["a", 3],
    ]));
  it("rejects inverted bot allocation limits", () =>
    expect(() =>
      parseCatalog({
        ...defaultCatalog,
        plans: [{ ...defaultCatalog.plans[0], min: 100, max: 20 }],
      }),
    ).toThrow());
  it("rejects an operations activation flag in editable settings", () =>
    expect(() => parseCatalog({ ...defaultCatalog, financialOperationsEnabled: true })).toThrow());
});

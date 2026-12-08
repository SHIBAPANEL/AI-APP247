import type { ConsoleBadge, ConsoleRole } from "./console-types";

// Account recognition is universal; reviewed achievements remain stored awards.
export function personalBadges(awards: ConsoleBadge[], joinedAt: string): ConsoleBadge[] {
  return [
    { key: "welcome", name: "Welcome", awardedAt: joinedAt },
    ...awards.filter((badge) => badge.key !== "welcome"),
  ];
}

export const canBuildTeam = (roles: ConsoleRole[]) => roles.includes("alpha");
export const canNominateAlpha = canBuildTeam;
export const canReviewNomination = (roles: ConsoleRole[]) => roles.includes("admin");
export const badgeKey = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
export const badgeProgress = (activeStakers: number, target: number) =>
  Math.min(100, Math.max(0, (activeStakers / target) * 100));
export type BoardEntry = {
  id: string;
  username: string;
  name: string;
  tier: string;
  badges: number;
  rank: number;
};
export const rankBoard = (rows: Omit<BoardEntry, "rank">[]): BoardEntry[] => {
  const sorted = [...rows].sort(
    (a, b) => b.badges - a.badges || a.username.localeCompare(b.username),
  );
  return sorted.map((entry, index) => ({
    ...entry,
    rank: sorted.findIndex((r) => r.badges === entry.badges) + 1,
  }));
};

export function recognitionBoardResult(
  rows: Omit<BoardEntry, "rank">[],
  error: { code?: string } | null,
) {
  if (error) {
    return {
      entries: [] as BoardEntry[],
      status: error.code === "PGRST202" ? "setup_required" as const : "unavailable" as const,
    };
  }
  return { entries: rankBoard(rows), status: "ready" as const };
}

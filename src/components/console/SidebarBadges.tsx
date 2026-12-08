import { Link } from "@tanstack/react-router";
import { ArrowUpRight, Check, Sparkles } from "lucide-react";
import { BadgeArt } from "./BadgeArt";
import { Button } from "@/components/ui/button";
import type { ConsoleBadge } from "@/lib/console-types";

export function SidebarBadges({ badges, collapsed }: { badges: ConsoleBadge[]; collapsed: boolean }) {
  const featured = badges.at(-1);
  if (!featured) return null;

  if (collapsed) {
    return (
      <Link to="/console/badges" title={`${badges.length} earned badges`} aria-label="Your earned badges" className="mx-2 mb-3 block rounded-lg border border-primary/30 bg-primary/5 p-1">
        <BadgeArt variant={featured.key === "welcome" ? 0 : 2} />
      </Link>
    );
  }

  return (
    <section aria-label="Your earned badges" className="sidebar-badges relative mx-3 mb-3 shrink-0 overflow-hidden rounded-lg border border-primary/25 px-3 pb-3 pt-3">
      <div className="relative flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-1.5 text-xs font-medium"><Sparkles className="h-3.5 w-3.5 text-primary" />Your badges</h2>
        <span className="font-mono text-[10px] text-muted-foreground">{badges.length} earned</span>
      </div>
      <div className="relative flex items-center gap-2 py-2">
        <BadgeArt variant={featured.key === "welcome" ? 0 : 2} className="!w-20 shrink-0" />
        <div className="min-w-0">
          <p className="break-words text-sm font-semibold leading-snug">{featured.name}</p>
          <p className="mt-1.5 flex items-center gap-1 text-[10px] text-primary"><Check className="h-3 w-3 shrink-0" />{featured.key === "welcome" ? "Your journey begins" : "Achievement unlocked"}</p>
        </div>
      </div>
      {badges.length > 1 && (
        <div className="mb-2 flex flex-wrap items-center gap-1 border-t border-primary/15 pt-2">
          {badges.slice(0, 4).map((badge, i) => (
            <span key={badge.key} title={badge.name} className="w-9"><BadgeArt variant={badge.key === "welcome" ? 0 : i + 1} /></span>
          ))}
          {badges.length > 4 && <span className="text-[10px] text-muted-foreground">+{badges.length - 4}</span>}
        </div>
      )}
      <Button asChild variant="ghost" size="sm" className="relative h-7 w-full justify-between px-1 text-xs text-muted-foreground">
        <Link to="/console/badges">View collection<ArrowUpRight className="h-3.5 w-3.5" /></Link>
      </Button>
    </section>
  );
}
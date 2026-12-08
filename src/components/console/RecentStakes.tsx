import { Link } from "@tanstack/react-router";
import { ArrowUpRight, Layers } from "lucide-react";
import type { ConsolePosition } from "@/lib/console-types";
import type { StakingWorkspace } from "@/lib/staking";
import { Button } from "@/components/ui/button";
import { BotArt } from "./BotArt";
import { StakeCountdown } from "./StakeCountdown";
import { DailyEarningsProgress } from "./DailyEarningsProgress";
import { Empty, StatusPill, money } from "./parts";

export function RecentStakes({ positions, subscriptions }: { positions: ConsolePosition[]; subscriptions: StakingWorkspace["positions"] }) {
  const recent = [...positions].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)).slice(0, 4);
  const slugs = ["nexus-dual-net", "omnichain-multi", "apex-synergy", "delta-whale"];
  return (
    <section className="space-y-4" aria-labelledby="recent-stakes-title">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="recent-stakes-title" className="flex items-center gap-2 text-lg font-semibold"><Layers className="size-5 text-primary" />Recent stakes</h2>
        <Button asChild variant="ghost" size="sm"><Link to="/console/positions">My stakes<ArrowUpRight className="size-4" /></Link></Button>
      </div>
      {recent.length === 0 ? <Empty>No stakes yet.</Empty> : (
        <div className="grid gap-4 xl:grid-cols-2">
          {recent.map(position => (
            <article key={position.id} className="min-w-0 space-y-4 rounded-lg border bg-surface/50 p-4 sm:p-5">
              <div className="flex items-center gap-3">
                <BotArt variant={Math.max(0, slugs.indexOf(position.planSlug))} className="h-16 w-16 shrink-0" />
                <div className="min-w-0 flex-1"><h3 className="break-words font-semibold">{position.planName}</h3><p className="mt-1 text-xs capitalize text-muted-foreground">{position.mode} · {position.lockDays}-day term</p></div>
                <StatusPill value={position.status} />
              </div>
              <div><p className="text-xs text-muted-foreground">Staked amount</p><p className="mt-1 text-2xl font-semibold tabular-nums">{money(position.amount, position.asset)}</p></div>
              <StakeCountdown subscriptionUntil={subscriptions.find(stake => stake.id === position.id)?.subscriptionUntil ?? null} />
              <DailyEarningsProgress stake={subscriptions.find(stake => stake.id === position.id)} position={position} />
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
import { useEffect, useState } from "react";
import { TrendingUp } from "lucide-react";
import { dailyEarningsProgress, type StakingWorkspace } from "@/lib/staking";
import type { ConsolePosition } from "@/lib/console-types";
import { money } from "./parts";

export function DailyEarningsProgress({ stake, position }: { stake: StakingWorkspace["positions"][number] | undefined; position: ConsolePosition | undefined }) {
 const [now, setNow] = useState<number | null>(null);
 useEffect(() => { setNow(Date.now()); const timer = window.setInterval(() => setNow(Date.now()), 60000); return () => window.clearInterval(timer); }, []);
 if (!position || !stake?.progress || now === null) return <p className="text-sm text-muted-foreground">Uncredited earnings {now === null ? "loading…" : "unavailable."}</p>;
 const progress = dailyEarningsProgress({ principal: position.amount, rate: stake.rate, startedAt: position.startedAt, maturesAt: stake.maturesAt, ...stake.progress }, now);
 const days = position.mode === "simple" ? 7 : 30;
 const completed = stake.status === "completed";
 return <div className="space-y-3 rounded-lg border border-primary/20 bg-primary/5 p-4">
  <div className="flex flex-wrap items-start justify-between gap-3">
   <div><p className="flex items-center gap-2 text-sm font-medium"><TrendingUp className="size-4 shrink-0 text-primary" />Accumulated earnings</p><p className="mt-1 break-words text-2xl font-semibold tabular-nums text-primary">{money(completed ? 0 : progress.amount)}</p><p className="text-xs text-muted-foreground">Uncredited · estimated</p></div>
   <div className="text-sm sm:text-right"><p>{money(position.amount * stake.rate)} per eligible day</p><p className="mt-1 text-xs text-muted-foreground">Earnings credited every {days} days</p></div>
  </div>
  <p className="text-xs leading-relaxed text-muted-foreground">{completed ? "This stake has completed its reward cycles." : `Since the last credited cycle, during subscribed days only. Not included in Earned or Available for withdrawal until the ${days}-day reward cycle is processed.`}</p>
 </div>;
}
import { useEffect, useState } from "react";
import { Cpu, CalendarClock, PauseCircle, Zap } from "lucide-react";
import { stakeCountdown } from "@/lib/stake-countdown";
import { shortDate } from "./parts";

export function StakeCountdown({ subscriptionUntil }: { subscriptionUntil: string | null }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const interval = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, []);
  const remaining = now === null ? null : stakeCountdown(subscriptionUntil, now);
  const values = remaining ? [remaining.days, remaining.hours, remaining.minutes, remaining.seconds] : null;
  return (
    <div className="gradient-border panel-ai relative isolate overflow-hidden rounded-lg p-4 sm:p-5">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-primary via-cyan to-transparent" />
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="grid size-9 shrink-0 place-items-center rounded-lg border border-primary/30 bg-primary/10 text-primary"><Cpu className="size-5" /></span>
          <div><p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">Bot subscription</p><p className="mt-0.5 text-sm font-semibold">Earning time remaining</p></div>
        </div>
        <span className="flex shrink-0 items-center gap-1.5 pt-1 text-[10px] font-medium text-primary">
          {remaining?.ended ? <PauseCircle className="size-3.5 text-warning" /> : <Zap className="size-3.5" />}
          {remaining ? remaining.ended ? "Ended" : "Subscribed" : "—"}
        </span>
      </div>
      <div role="timer" aria-label="Time until bot earning subscription ends" className="my-5 grid grid-cols-4 divide-x divide-primary/20">
        {["Days", "Hours", "Minutes", "Seconds"].map((label, index) => (
          <div key={label} className="min-w-0 px-1 text-center">
            <p className="font-mono text-3xl font-semibold leading-none tabular-nums text-primary sm:text-4xl">{values ? String(values[index]).padStart(2, "0") : "—"}</p>
            <p className="mt-2 text-[10px] uppercase tracking-wider text-muted-foreground">{label}</p>
          </div>
        ))}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-primary/15 pt-3">
        <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground"><CalendarClock className="size-3.5" />{subscriptionUntil ? `Ends ${shortDate(subscriptionUntil)}` : "Subscription end date unavailable"}</p>
        {remaining && !remaining.ended && <span className="flex items-center gap-0.5" aria-hidden="true">{Array.from({length: 12}, (_, i) => <span key={i} className={i % 3 === 0 ? "h-2 w-1 rounded-sm bg-cyan/70" : "h-1 w-1 rounded-sm bg-primary/40"} />)}</span>}
        {remaining?.ended && <p className="text-xs font-medium text-warning">Subscription ended, rewards paused</p>}
      </div>
    </div>
  );
}
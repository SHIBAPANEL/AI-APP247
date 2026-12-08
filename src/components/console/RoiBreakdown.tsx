import { projectRewards } from "@/lib/roi";
import { type RewardMode } from "@/lib/bot-selection";
import { usd, type Plan } from "@/lib/site-data";

export function RoiBreakdown({ plan, amount, mode }: { plan: Plan; amount: number; mode: RewardMode }) {
  const projection = projectRewards(plan, amount, mode);
  const money = (value: number) => usd(Math.round(value * 100) / 100);
  const daily = amount * projection.effectiveDailyRate;
  const rate = Number((projection.effectiveDailyRate * 100).toFixed(2));
  const rows = [
    { label: `${rate}% daily ROI`, value: money(daily), description: "Per eligible day." },
    { label: mode === "simple" ? "Weekly rewards" : "30-day rewards", value: money(daily * projection.cycleDays), description: `Per full ${projection.cycleDays === 7 ? "seven" : "30"}-day cycle.` },
    { label: "Projected rewards", value: money(projection.projectedRewards), description: `${money(daily)} × ${projection.horizonDays} eligible days.` },
    { label: "Projected total at term end", value: money(projection.projectedTotal), description: `Your original ${money(amount)} plus ${money(projection.projectedRewards)} in rewards—not ${money(projection.projectedTotal)} profit.` },
  ];
  return <div className="rounded-lg border border-primary/30 bg-primary/5 p-4">
    <p className="font-mono text-[10px] uppercase text-cyan">ROI calculator · projection only</p>
    <dl className="mt-3 divide-y divide-border">
      {rows.map(row => <div key={row.label} className="py-3 first:pt-0">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <dt className="text-sm font-medium">{row.label}</dt>
          <dd className="font-mono text-lg font-semibold text-primary">{row.value}</dd>
        </div>
        <dd className="mt-1 text-xs leading-relaxed text-muted-foreground">{row.description}</dd>
      </div>)}
    </dl>
    <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">Assumes subscription coverage for all {projection.horizonDays} days; subscription fees are excluded. The trial alone does not cover the full term. Principal stays locked for {projection.horizonDays} days. Actual rewards require eligible days and available reward funding and are never guaranteed.</p>
  </div>;
}
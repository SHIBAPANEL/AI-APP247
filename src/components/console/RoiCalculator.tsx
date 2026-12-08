import { useState } from "react";
import { Calculator, RefreshCw, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { allocationError, type RewardMode } from "@/lib/bot-selection";
import { planDailyRate } from "@/lib/roi";
import { RoiBreakdown } from "./RoiBreakdown";
import { usd, type Plan } from "@/lib/site-data";
import { cn } from "@/lib/utils";

export function RoiCalculator({ plans }: { plans: Plan[] }) {
  const [slug, setSlug] = useState(plans[0]?.slug ?? "");
  const [amount, setAmount] = useState("");
  const [mode, setMode] = useState<RewardMode>("simple");
  const plan = plans.find((p) => p.slug === slug) ?? plans[0];

  const error = plan ? allocationError(plan, amount) : "No bot available.";
  const hasProjection = Boolean(plan && !error && amount.trim());

  if (!plan) return null;

  return (
    <section className="panel-ai p-6">
      <div className="flex items-center gap-2">
        <Calculator className="h-4 w-4 text-primary" />
        <h2 className="text-lg font-semibold">ROI calculator</h2>
      </div>
      <p className="mt-1 text-sm text-muted-foreground">
        See what a bot subscription could return on your locked allocation. Projection only — rewards
        are never guaranteed.
      </p>

      <div className="mt-5 grid gap-4 sm:grid-cols-3">
        <div>
          <label htmlFor="roi-bot" className="text-xs font-medium text-muted-foreground">
            Bot
          </label>
          <select
            id="roi-bot"
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            className="mt-1.5 h-11 w-full rounded-md border bg-background px-3 text-sm"
          >
            {plans.map((p) => (
              <option key={p.slug} value={p.slug}>
                {p.name} · {(planDailyRate(p) * 100).toFixed(0)}% ROI
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="roi-amount" className="text-xs font-medium text-muted-foreground">
            Allocation (USD)
          </label>
          <Input
            id="roi-amount"
            inputMode="decimal"
            type="number"
            min={plan.min}
            max={plan.max}
            step="0.01"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder={String(plan.min)}
            className="mt-1.5 h-11 font-mono"
            aria-invalid={Boolean(amount.trim()) && Boolean(error)}
          />
          {amount.trim() && error && <p className="mt-1.5 text-xs text-destructive">{error}</p>}
        </div>
        <div>
          <span className="text-xs font-medium text-muted-foreground">Reward mode</span>
          <div className="mt-1.5 grid grid-cols-2 gap-2">
            {(["simple", "compound"] as const).map((value) => (
              <Button
                key={value}
                type="button"
                variant={mode === value ? "secondary" : "outline"}
                aria-pressed={mode === value}
                onClick={() => setMode(value)}
                className={cn("h-11 capitalize", mode === value && "border border-primary text-primary")}
              >
                {value === "simple" ? <Wallet className="h-4 w-4" /> : <RefreshCw className="h-4 w-4" />}
                {value}
              </Button>
            ))}
          </div>
        </div>
      </div>

      {hasProjection ? (
        <div className="mt-5">
          <RoiBreakdown plan={plan} amount={Number(amount)} mode={mode} />
        </div>
      ) : (
        <p className="mt-5 rounded-lg border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">
          Enter an allocation between {usd(plan.min)} and {usd(plan.max)} to see the projection.
        </p>
      )}
    </section>
  );
}


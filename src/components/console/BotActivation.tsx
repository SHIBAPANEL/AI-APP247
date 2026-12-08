import { Link } from "@tanstack/react-router";
import { ArrowRight, Check, LayoutDashboard, LockKeyhole, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { rewardCycleDays, type RewardMode } from "@/lib/bot-selection";
import { usd } from "@/lib/site-data";
import { BotArt } from "./BotArt";

export type BotActivationDetails = {
  id: string; name: string; variant: number; amount: number; mode: RewardMode;
  rate: number; lockDays: number; subscriptionDays: number; fee: number; trial: boolean;
};

export function BotActivation({ details, onClose }: { details: BotActivationDetails | null; onClose: () => void }) {
  if (!details) return null;
  const cycle = rewardCycleDays(details.mode);
  const daily = details.amount * details.rate;
  const money = (amount: number) => usd(Math.round(amount * 100) / 100);
  return <Dialog open onOpenChange={open => { if (!open) onClose(); }}>
    <DialogContent className="max-h-[90dvh] w-[calc(100%_-_2rem)] max-w-xl overflow-y-auto rounded-lg p-0">
      <div className="relative border-b bg-primary/5 px-6 pb-6 pt-5 text-center">
        <BotArt variant={details.variant} className="mx-auto h-36 w-52 motion-safe:animate-in motion-safe:zoom-in-95 motion-safe:duration-700" />
        <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-full border border-primary/30 bg-primary/10 text-primary motion-safe:animate-in motion-safe:zoom-in-50 motion-safe:duration-500"><Check className="h-5 w-5" /></div>
        <p className="mb-2 font-mono text-[10px] uppercase text-primary">Activation confirmed</p>
        <DialogTitle className="text-2xl">{details.name} is activated</DialogTitle>
        <DialogDescription className="mt-2">Your {money(details.amount)} allocation is now locked. Your bot’s reward schedule has started.</DialogDescription>
      </div>
      <div className="space-y-5 px-5 pb-6 sm:px-6">
        <dl className="grid grid-cols-2 gap-4 border-b py-4 text-sm">
          <div><dt className="flex items-center gap-1.5 text-xs text-muted-foreground"><LockKeyhole className="h-3.5 w-3.5" />Principal lock</dt><dd className="mt-1 font-medium">{details.lockDays} days</dd></div>
          <div><dt className="flex items-center gap-1.5 text-xs text-muted-foreground"><Wallet className="h-3.5 w-3.5" />Subscription</dt><dd className="mt-1 font-medium">{details.trial ? `${details.subscriptionDays}-day trial` : `${money(details.fee)} · ${details.subscriptionDays} days`}</dd></div>
        </dl>
        <div>
          <h3 className="text-sm font-semibold">Your reward calculation</h3>
          <dl className="mt-3 divide-y text-sm">
            {[
              [`${Number((details.rate * 100).toFixed(2))}% daily ROI`, money(daily), `${money(details.amount)} × ${Number((details.rate * 100).toFixed(2))}% per eligible day.`],
              [details.mode === "simple" ? "Weekly rewards" : "30-day rewards", money(daily * cycle), `${money(daily)} × ${cycle} eligible days per full cycle.`],
              ["Projected term rewards", money(daily * details.lockDays), `${money(daily)} × ${details.lockDays} eligible days.`],
              ["Principal + projected rewards", money(details.amount + daily * details.lockDays), `Includes your original ${money(details.amount)}; this total is not profit.`],
            ].map(([label, value, description]) => <div key={label} className="py-3"><div className="flex flex-wrap items-baseline justify-between gap-2"><dt className="font-medium">{label}</dt><dd className="font-mono text-lg font-semibold text-primary">{value}</dd></div><dd className="mt-1 text-xs leading-relaxed text-muted-foreground">{description}</dd></div>)}
          </dl>
          <p className="text-xs leading-relaxed text-muted-foreground">Projections assume subscription coverage for the full term and exclude fees. Rewards require eligible days and available reward funding; they are not guaranteed. No automatic reinvestment or subscription renewal.</p>
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          <Button asChild variant="outline" onClick={onClose}><Link to="/console"><LayoutDashboard className="h-4 w-4" />Go to Dashboard</Link></Button>
          <Button asChild onClick={onClose}><Link to="/console/positions">Go to My stakes<ArrowRight className="h-4 w-4" /></Link></Button>
        </div>
      </div>
    </DialogContent>
  </Dialog>;
}
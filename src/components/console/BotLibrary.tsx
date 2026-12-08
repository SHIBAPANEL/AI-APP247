import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, Check, ChevronLeft, LockKeyhole, RefreshCw, Wallet, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { BotArt } from "./BotArt";
import { allocationError, rewardCycleDays, type RewardMode } from "@/lib/bot-selection";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { stakingOptions, activateBot } from "@/lib/staking.functions";
import { toast } from "sonner";
import { planDailyRate } from "@/lib/roi";
import { RoiBreakdown } from "./RoiBreakdown";
import { usd, type Plan } from "@/lib/site-data";
import { cn } from "@/lib/utils";
import { botTrialDays } from "@/lib/bot-trial";
import { BotActivation, type BotActivationDetails } from "./BotActivation";

const identities = ["Dual-network architecture", "Connected across chains", "Precision at scale", "Large-scale infrastructure"];

export function BotLibrary({ plans, acceptedTeam, adminExempt = false, compact = false }: { plans: Plan[]; acceptedTeam: boolean; adminExempt?: boolean; compact?: boolean }) {
  const [selected, setSelected] = useState<Plan | null>(null);
  const [open, setOpen] = useState(false);
  const [activation, setActivation] = useState<BotActivationDetails | null>(null);
  return <section className="space-y-5">
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div><p className="mb-2 font-mono text-[10px] uppercase text-cyan">AI / STAKING INFRASTRUCTURE</p><h2 className="text-2xl font-semibold">{compact ? "Your staking bots" : "Choose your staking bot"}</h2></div>
      {compact && <Button asChild variant="ghost" size="sm"><Link to="/console/bots">Explore all bots <ArrowRight className="h-4 w-4" /></Link></Button>}
    </div>
    <p className="text-xs text-muted-foreground">One subscription trial per new account, on one bot. Choose a paid subscription after the trial; no automatic charge. Principal lock periods still apply.</p>
    <div className={cn("grid gap-4 sm:grid-cols-2", compact && "xl:grid-cols-4")}>
      {plans.map((plan, i) => <article key={plan.slug} className={cn("bot-card group overflow-hidden rounded-lg border bg-card", selected?.slug === plan.slug && "border-primary")}>
        <div className="relative">
          <div className="absolute inset-x-4 top-4 flex justify-between font-mono text-[10px] text-muted-foreground"><span>BK / 0{i+1}</span><span>{selected?.slug === plan.slug ? "SELECTED" : "CONCEPT"}</span></div>
          <BotArt variant={i} className={compact ? "h-44" : "h-60"} />
        </div>
        <div className={cn("space-y-4 p-5 pt-0", !compact && "sm:p-6 sm:pt-0")}>
          <div><h3 className="text-lg font-semibold">{plan.name}</h3><p className="mt-1 text-xs text-muted-foreground">{identities[i] ?? plan.description}</p></div>
          <div className="border-y py-3"><p className="text-[10px] uppercase text-muted-foreground">Allocation range</p><p className="mt-1 font-mono text-sm">{usd(plan.min)} – {usd(plan.max)}</p></div>
          <div className="flex items-baseline justify-between gap-2"><p className="text-[10px] uppercase text-muted-foreground">Daily ROI</p><p className="font-mono text-lg font-semibold text-primary">{(planDailyRate(plan) * 100).toFixed(0)}%</p></div>
          <dl className="flex justify-between gap-2 text-xs"><div><dt className="text-muted-foreground">Principal term</dt><dd className="mt-1 font-medium">{plan.lockDays} days</dd></div><div className="text-right"><dt className="text-muted-foreground">Subscription</dt><dd className="mt-1 font-medium">{usd(plan.monthlyFee)}/month</dd></div></dl>
          {botTrialDays(plan) > 0 && <p className="text-xs font-medium text-primary">{botTrialDays(plan)}-day subscription trial · new signups</p>}
          <Button variant="outline" className="w-full justify-between" onClick={() => { setSelected(plan); setOpen(true); }}>{selected?.slug === plan.slug ? "Review selection" : "Select bot"}<ArrowRight className="h-4 w-4" /></Button>
        </div>
      </article>)}
    </div>
    {selected && <div className="flex flex-wrap items-center justify-between gap-3 border-y py-4 text-sm"><p><span className="text-muted-foreground">Your selection</span><span className="ml-3 font-medium">{selected.name}</span></p></div>}
    <Dialog open={open} onOpenChange={setOpen}>
      {selected && <BotSetup key={selected.slug + String(open)} plan={selected} variant={Math.max(0, plans.findIndex(p => p.slug === selected.slug))} acceptedTeam={acceptedTeam} adminExempt={adminExempt} onActivated={details => { setOpen(false); setActivation(details); }} />}
    </Dialog>
    <BotActivation details={activation} onClose={() => setActivation(null)} />
  </section>;
}

function BotSetup({ plan, variant, acceptedTeam, adminExempt, onActivated }: { plan: Plan; variant: number; acceptedTeam: boolean; adminExempt: boolean; onActivated: (details: BotActivationDetails) => void }) {
  const [amount, setAmount] = useState("");
  const [mode, setMode] = useState<RewardMode>("simple");
  const [review, setReview] = useState(false);
  const [attempted, setAttempted] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => { if (panel.current) panel.current.scrollTop = 0; }, [review]);
  const { data: workspace } = useSuspenseQuery(stakingOptions);
  const client = useQueryClient(); const activate = useServerFn(activateBot);
  const terms = workspace.plans.find(p => p.slug === plan.slug);
  const [busy, setBusy] = useState(false), [message, setMessage] = useState(""), [requestId, setRequestId] = useState(""), [activated, setActivated] = useState(false);
  const error = allocationError(terms ? {min:terms.min,max:terms.max} : plan, amount);
  const trial = !workspace.trialClaimed && Boolean(terms?.trialDays);
  const fee = trial ? 0 : terms?.fee ?? plan.monthlyFee;
  const eligible = workspace.ready && workspace.eligible && Boolean(terms?.enabled) && !error && Number(amount)+fee<=workspace.wallet;
  async function start() {
    if (!eligible || busy || !terms) return;
    const id = requestId || crypto.randomUUID();
    setRequestId(id); setBusy(true);
    try {
      const r = await activate({ data: { id, slug: plan.slug, amount: Number(amount), mode, trial } });
      setMessage(r.message);
      if (r.ok) {
        setActivated(true);
        onActivated({ id, name: terms.name, variant, amount: Number(amount), mode, rate: terms.rate, lockDays: terms.lockDays, subscriptionDays: trial ? terms.trialDays : 30, fee, trial });
        void Promise.all(["staking-workspace", "member-console", "admin-console", "withdrawal-workspace"].map(k => client.invalidateQueries({ queryKey: [k] }))).catch(() => toast.error("Your bot is activated, but balances could not refresh. Refresh My stakes."));
      }
    } catch { setMessage("Activation could not be confirmed. Retry the same selection."); }
    finally { setBusy(false); }
  }
  return <DialogContent ref={panel} className="max-h-[90dvh] w-[calc(100%_-_2rem)] max-w-2xl overflow-y-auto rounded-lg p-0">
    <div className="border-b px-6 pb-5 pt-6">
      <p className="mb-3 font-mono text-[10px] uppercase text-cyan">{review ? "02 / REVIEW" : "01 / ALLOCATION"}</p>
      <DialogTitle className="text-2xl">{plan.name}</DialogTitle>
      <DialogDescription className="mt-2">{review ? "Confirm your locked allocation and subscription terms." : "Choose your allocation and reward mode."}</DialogDescription>
    </div>
    <div className="space-y-5 px-6 pb-6">
      {!review ? <>
        <div className="flex items-center gap-4 border-b pb-3"><BotArt variant={variant} className="h-24 w-24 shrink-0 sm:h-28 sm:w-36" /><dl className="min-w-0 space-y-2 text-xs"><div><dt className="text-muted-foreground">Allocation</dt><dd className="font-mono">{usd(plan.min)} – {usd(plan.max)}</dd></div><div><dt className="text-muted-foreground">Principal term</dt><dd>{plan.lockDays} days</dd></div></dl></div>
        <div><label htmlFor="bot-amount" className="text-sm font-medium">Allocation amount (USD equivalent)</label><Input id="bot-amount" inputMode="decimal" type="number" min={plan.min} max={plan.max} step="0.01" value={amount} onChange={e => setAmount(e.target.value)} placeholder={String(plan.min)} className="mt-2 h-12 font-mono" aria-invalid={attempted && Boolean(error)} aria-describedby={attempted && error ? "bot-amount-error" : undefined} />{attempted && error && <p id="bot-amount-error" role="alert" className="mt-2 text-xs text-destructive">{error}</p>}</div>
        <fieldset><legend className="mb-2 text-sm font-medium">Reward mode</legend><div className="grid grid-cols-2 gap-2">{(["simple", "compound"] as const).map(value => <Button key={value} variant={mode === value ? "secondary" : "outline"} aria-pressed={mode === value} onClick={() => setMode(value)} className={cn("h-12 capitalize", mode === value && "border border-primary text-primary")}>{value === "simple" ? <Wallet className="h-4 w-4" /> : <RefreshCw className="h-4 w-4" />}{value}</Button>)}</div><p className="mt-3 text-xs text-muted-foreground">{mode === "simple" ? "Eligible rewards have a weekly withdrawal cycle." : "Eligible compound rewards have a 30-day withdrawal cycle."} Principal stays locked for {plan.lockDays} days. Rewards are not guaranteed.</p></fieldset>
        {botTrialDays(plan) > 0 && <div className="space-y-2 border-t pt-4"><p className="text-sm font-medium text-primary">{botTrialDays(plan)}-day subscription trial</p><p className="text-xs text-muted-foreground">New accounts only, once across all bots. The trial covers subscription fees, not your allocation. Principal stays locked for {plan.lockDays} days. After the trial, choose a paid subscription to this bot or another; no automatic charge.</p></div>}
        <div className="flex justify-between border-t pt-4 text-sm"><span className="text-muted-foreground">Subscription after trial</span><span className="font-mono">{usd(plan.monthlyFee)}/month</span></div>
        {!error && amount.trim() && <RoiBreakdown plan={plan} amount={Number(amount)} mode={mode} />}
        <Button className="w-full" onClick={() => { setAttempted(true); if (!error) setReview(true); }}>Review selection <ArrowRight className="h-4 w-4" /></Button>
      </> : <>
        <dl className="divide-y text-sm">{[["Bot", plan.name], ["Allocation", usd(Number(amount))], ["Reward mode", mode === "simple" ? "Simple" : "Compound"], ["Reward withdrawal cycle", `${rewardCycleDays(mode)} days · rewards only`], ["Principal lock", `${plan.lockDays} days from confirmed activation`], ...(botTrialDays(plan) > 0 ? [["New-signup trial", `${botTrialDays(plan)} days · once per account`]] : []), ["Subscription after trial", `${usd(plan.monthlyFee)}/month · your choice`], ["Planned assets", plan.asset], ["Network", plan.network]].map(([label,value]) => <div key={label} className="flex justify-between gap-4 py-3"><dt className="text-muted-foreground">{label}</dt><dd className="max-w-[60%] text-right">{value}</dd></div>)}</dl>
        <div className="space-y-3 border-y py-4 text-xs"><p>Wallet balance: {usd(workspace.wallet)}</p><p>Subscription today: {trial ? `${terms?.trialDays}-day trial` : `${usd(fee)} for 30 days`}</p><p>Daily ROI: {((terms?.rate ?? planDailyRate(plan))*100).toFixed(1)}%</p><p>Rewards credit every {rewardCycleDays(mode)} days; no automatic reinvestment or subscription renewal.</p>{!workspace.ready ? <p className="text-warning">Staking setup is unavailable.</p> : !terms?.enabled ? <p className="text-warning">The operations team must enable this bot.</p> : !workspace.eligible ? <p className="text-warning">Complete your team and identity setup first.</p> : !eligible && <p className="text-warning">Fund your wallet to cover the allocation and subscription.</p>}</div>
        {message && <p role="status" className="text-sm text-primary">{message}</p>}
        <div className="flex gap-2"><Button variant="outline" disabled={busy||activated} onClick={() => setReview(false)} aria-label="Edit allocation"><ChevronLeft className="h-4 w-4" />Edit</Button><Button disabled={!eligible||busy||activated} onClick={()=>void start()} className="flex-1"><LockKeyhole className="h-4 w-4" />{activated ? "Bot activated" : busy ? "Activating…" : "Activate bot"}</Button></div>
      </>}
    </div>
  </DialogContent>;
}

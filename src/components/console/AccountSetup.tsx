import { useEffect, useState } from "react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Link, useRouterState } from "@tanstack/react-router";
import { ArrowUpRight, Check, ShieldCheck, Sparkles, Users, Wallet } from "lucide-react";
import { consoleOptions } from "@/lib/console";
import { accountSetup, needsSetupReminder } from "@/lib/account-setup";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

function SetupIllustration({ pct, className }: { pct: number; className?: string }) {
  const r = 34;
  const c = 2 * Math.PI * r;
  return (
    <svg viewBox="0 0 120 120" className={className} aria-hidden>
      <defs>
        <linearGradient id="setup-ring" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="var(--primary)" />
          <stop offset="1" stopColor="var(--accent)" />
        </linearGradient>
        <radialGradient id="setup-glow">
          <stop offset="0" stopColor="var(--primary)" stopOpacity="0.35" />
          <stop offset="1" stopColor="var(--primary)" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="60" cy="60" r="58" fill="url(#setup-glow)" />
      <g className="origin-center animate-[spin_18s_linear_infinite]" style={{ transformOrigin: "60px 60px" }}>
        <circle cx="60" cy="60" r="50" fill="none" stroke="var(--primary)" strokeOpacity="0.25" strokeDasharray="2 6" />
        <circle cx="60" cy="10" r="3" fill="var(--accent)" />
        <circle cx="110" cy="60" r="2.5" fill="var(--primary)" />
      </g>
      <circle cx="60" cy="60" r={r} fill="none" stroke="var(--muted)" strokeWidth="6" />
      <circle
        cx="60" cy="60" r={r} fill="none" stroke="url(#setup-ring)" strokeWidth="6" strokeLinecap="round"
        strokeDasharray={c} strokeDashoffset={c * (1 - pct)} transform="rotate(-90 60 60)"
        style={{ transition: "stroke-dashoffset 700ms ease" }}
      />
      {/* robot head */}
      <line x1="60" y1="38" x2="60" y2="44" stroke="var(--primary)" strokeWidth="2" />
      <circle cx="60" cy="36" r="2.5" fill="var(--accent)" className="animate-pulse" />
      <rect x="45" y="44" width="30" height="26" rx="8" fill="var(--card)" stroke="var(--primary)" strokeWidth="2" />
      <rect x="50" y="52" width="20" height="6" rx="3" fill="var(--primary)" className="animate-pulse" />
      <rect x="55" y="63" width="10" height="2" rx="1" fill="var(--accent)" />
    </svg>
  );
}

function Progress({ pct }: { pct: number }) {
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
      <div
        className="h-full rounded-full bg-gradient-to-r from-primary to-accent transition-[width] duration-700"
        style={{ width: `${Math.max(pct * 100, 4)}%` }}
      />
    </div>
  );
}

export function AccountSetup() {
  const { data } = useSuspenseQuery(consoleOptions);
  const [open, setOpen] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const pathname = useRouterState({ select: state => state.location.pathname });
  const reminder = needsSetupReminder(data);
  useEffect(() => {
    setOpen(reminder && !dismissed && pathname === "/console");
  }, [reminder, dismissed, pathname]);
  function changeOpen(next: boolean) {
    setOpen(next);
    if (!next) setDismissed(true);
  }
  const steps = accountSetup(data);
  const complete = steps.filter(step => step.done).length;
  if (complete === steps.length) return null;
  const pct = complete / steps.length;
  const next = steps.find(s => !s.done);
  return (
    <>
      <div className="relative mb-6 overflow-hidden rounded-2xl border border-primary/25 bg-gradient-to-br from-primary/10 via-card to-accent/5 p-5 sm:p-6">
        <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-primary/10 blur-3xl" />
        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center">
          <SetupIllustration pct={pct} className="h-24 w-24 shrink-0" />
          <div className="min-w-0 flex-1 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-primary"><Sparkles className="h-3.5 w-3.5" /> Account setup</p>
                <p className="text-lg font-semibold">Finish your account setup</p>
              </div>
              <span className="font-mono text-sm text-muted-foreground">{complete}/{steps.length} · {Math.round(pct * 100)}%</span>
            </div>
            <Progress pct={pct} />
            <div className="flex flex-wrap gap-2">
              {steps.map(step => (
                <span key={step.key} className={cn("inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs", step.done ? "border-primary/40 bg-primary/10 text-primary" : "text-muted-foreground")}>
                  {step.done ? <Check className="h-3 w-3" /> : <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground/60" />}
                  {step.label}
                </span>
              ))}
            </div>
          </div>
          <Button onClick={() => setOpen(true)} className="gap-2 self-start sm:self-center">Continue setup <ArrowUpRight className="h-4 w-4" /></Button>
        </div>
      </div>
      <Dialog open={open} onOpenChange={changeOpen}>
        <DialogContent className="max-h-[85dvh] w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-2xl p-0">
          <div className="relative flex flex-col items-center overflow-hidden bg-gradient-to-b from-primary/15 to-transparent px-6 pb-4 pt-8 text-center">
            <SetupIllustration pct={pct} className="h-32 w-32" />
            <DialogHeader className="mt-2 items-center text-center">
              <DialogTitle className="text-2xl">Get your account ready</DialogTitle>
              <DialogDescription>{complete} of {steps.length} steps complete{next ? ` · next: ${next.label}` : ""}</DialogDescription>
            </DialogHeader>
            <div className="mt-4 w-full"><Progress pct={pct} /></div>
          </div>
          <ol className="space-y-2 px-6">
            {steps.map((step, index) => {
              const Icon = [Users, ShieldCheck, Wallet][index] ?? ShieldCheck;
              return <li key={step.key}><Link to={step.to} onClick={() => changeOpen(false)} className={cn("flex items-center gap-3 rounded-xl border p-4 transition-colors hover:border-primary/40", step.done && "border-primary/30 bg-primary/5")}>
                <span className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground", step.done && "bg-primary text-primary-foreground")}>
                  {step.done ? <Check className="h-5 w-5" /> : <Icon className="h-5 w-5" />}
                </span>
                <span className="min-w-0 flex-1 text-left"><span className="block text-sm font-medium">{index + 1}. {step.label}</span><span className="block break-words text-xs text-muted-foreground">{step.note}</span></span>
                {step.done ? <span className="text-xs text-primary">Done</span> : <ArrowUpRight className="h-4 w-4 shrink-0 text-primary" />}
              </Link></li>;
            })}
          </ol>
          <div className="flex flex-col gap-2 p-6 pt-4">
            {next && <Button asChild className="gap-2"><Link to={next.to} onClick={() => changeOpen(false)}>Start: {next.label} <ArrowUpRight className="h-4 w-4" /></Link></Button>}
            <Button variant="ghost" onClick={() => changeOpen(false)}>I'll do this later</Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

import { createFileRoute } from "@tanstack/react-router";
import { PageHero, Section, meta } from "@/components/site/SiteShell";
import { Button } from "@/components/ui/button";
import { useSuspenseQuery } from "@tanstack/react-query";
import { LockKeyhole, Bot } from "lucide-react";
import { usd } from "@/lib/site-data";
import { catalogOptions, financialOperationsEnabled } from "@/lib/platform";
import { botTrialDays } from "@/lib/bot-trial";

export const Route = createFileRoute("/staking/plans")({
  head: () => meta("Staking Plans", "The BITKERN AI staking plan catalogue: Nexus Dual Net, Omnichain Multi, Apex Synergy and Delta Whale."),
  loader: ({ context }) => context.queryClient.ensureQueryData(catalogOptions),
  component: Plans,
});

function Plans() {
  const { data: { plans } } = useSuspenseQuery(catalogOptions);
  return (
    <>
      <PageHero eyebrow="Plan catalogue" title="Staking plans" intro="Four tiers, each with its own allocation range, lock-up and subscription fee." />
      <Section className="space-y-8">
        <p className="text-sm text-muted-foreground">New signups receive one subscription trial on one bot: 30 days for Nexus, or 14 days for Omnichain, Apex or Delta. Then choose a paid subscription to the same bot or another. No automatic charge; principal stays locked for the original term.</p>
        <div className="grid gap-4 md:grid-cols-2">
          {plans.map((p, i) => (
            <div key={p.slug} className="panel-ai p-6 md:p-8">
              <div className="mb-6 flex items-center justify-between"><Bot className="h-7 w-7 text-primary" /><span className="font-mono text-xs text-muted-foreground">ENGINE / 0{i + 1}</span></div>
              <div className="mb-2"><h2 className="text-2xl font-medium">{p.name}</h2></div>
              <p className="mb-5 text-sm text-muted-foreground">{p.description}</p>
              <div className="mb-6 border-y py-5"><p className="mb-1 text-xs text-muted-foreground">Allocation range</p><p className="font-mono text-xl">{usd(p.min)} – {usd(p.max)}</p></div>
              <dl className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-x-4 gap-y-3 text-sm">
                <dt className="text-muted-foreground">Asset / network</dt><dd>{p.asset} · {p.network}</dd>
                <dt className="text-muted-foreground">Min allocation</dt><dd className="font-mono">{usd(p.min)}</dd>
                <dt className="text-muted-foreground">Max allocation</dt><dd className="font-mono">{usd(p.max)}</dd>
                <dt className="text-muted-foreground">Lock-up</dt><dd className="font-mono">{p.lockDays} days</dd>
                {botTrialDays(p) > 0 && <><dt className="text-muted-foreground">Subscription trial</dt><dd className="font-mono">{botTrialDays(p)} days · new signups</dd></>}
                <dt className="text-muted-foreground">Subscription after trial</dt><dd className="font-mono">{usd(p.monthlyFee)} / month</dd>
                <dt className="text-muted-foreground">Rewards</dt><dd>From verified network reward events</dd>
                <dt className="text-muted-foreground">Withdrawals</dt><dd>Principal locked until term end</dd>
                <dt className="text-muted-foreground">Risk level</dt><dd>{p.risk}</dd>
              </dl>
              <Button disabled={!financialOperationsEnabled} variant="outline" className="mt-6 w-full"><LockKeyhole />Staking unavailable</Button>
            </div>
          ))}
        </div>
      </Section>
    </>
  );
}

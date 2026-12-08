import { Wallet, RefreshCw, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createFileRoute, Link } from "@tanstack/react-router";
import { PageHero, Section, meta } from "@/components/site/SiteShell";

export const Route = createFileRoute("/staking/")({
  head: () => meta("Staking Overview", "Simple and compound staking on BITKERN AI, with locked positions, verified rewards and eligible withdrawals."),
  component: () => (
    <>
      <PageHero eyebrow="Staking" title="Staking overview" intro="Choose how verified rewards are handled: paid to your balance, or added back to your position." />
      <Section className="space-y-8">
        <div className="grid gap-4 md:grid-cols-2">
          <div className="panel-ai p-8"><Wallet className="mb-6 h-8 w-8 text-primary" /><h2 className="mb-3 text-2xl font-semibold">Simple staking</h2><p className="text-muted-foreground">Verified rewards are credited to your available balance and can be withdrawn when eligible. Your principal stays locked for the plan's duration.</p></div>
          <div className="panel-ai p-8"><RefreshCw className="mb-6 h-8 w-8 text-cyan" /><h2 className="mb-3 text-2xl font-semibold">Compound staking</h2><p className="text-muted-foreground">Verified rewards are automatically added to your position, increasing the staked amount. Compounded amounts follow the same lock-up rules.</p></div>
        </div>
        <div className="flex flex-wrap gap-3"><Button asChild><Link to="/staking/plans">Browse plan catalogue <ArrowRight /></Link></Button></div>
      </Section>
    </>
  ),
});

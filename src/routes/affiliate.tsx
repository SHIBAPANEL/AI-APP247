import { Users, Network, ArrowRight, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createFileRoute, Link } from "@tanstack/react-router";
import { PageHero, Section, meta } from "@/components/site/SiteShell";

export const Route = createFileRoute("/affiliate")({
  head: () => meta("Affiliate Program", "Referral tracking, team statistics, milestones and recognition for approved BITKERN AI participants."),
  component: () => (
    <>
      <PageHero eyebrow="Affiliate" title="Affiliate program" intro="Build meaningful connections. Explore the planned participant and leadership experiences, with recognition for genuine community contribution." />
      <Section className="space-y-8">
        <div className="grid gap-4 md:grid-cols-2">
          <div className="panel-ai p-8"><Users className="mb-6 h-8 w-8 text-primary" /><h2 className="mb-3 text-2xl font-semibold">Nano Console</h2><p className="text-muted-foreground">For standard participants: personal referral link, direct referral tracking, eligible commission records and milestone progress.</p></div>
          <div className="panel-ai p-8"><Network className="mb-6 h-8 w-8 text-cyan" /><h2 className="mb-3 text-2xl font-semibold">Alpha Console</h2><p className="text-muted-foreground">For approved KOLs and affiliate leaders: multi-level team tracking, lineage statistics, leadership badges and campaign tools.</p></div>
        </div>
        <div className="border-y py-8">
          <p className="mb-3 font-medium">Eligibility</p>
          <ul className="space-y-1.5 text-sm text-muted-foreground">
            <li className="flex items-start gap-3"><Check className="mt-1 h-4 w-4 shrink-0 text-primary" />Verified account with completed KYC</li>
            <li className="flex items-start gap-3"><Check className="mt-1 h-4 w-4 shrink-0 text-primary" />Referrals must be genuine, independent, eligible active stakers</li>
            <li className="flex items-start gap-3"><Check className="mt-1 h-4 w-4 shrink-0 text-primary" />Alpha Console access requires an approved application</li>
            <li className="flex items-start gap-3"><Check className="mt-1 h-4 w-4 shrink-0 text-primary" />Commission rates and calculation methods are published once approved</li>
          </ul>
        </div>
        <div className="flex flex-wrap gap-3"><Button asChild><Link to="/register" search={{ ref: "" }}>Request access <ArrowRight /></Link></Button><Button asChild variant="outline"><Link to="/badges">Badges & recognition</Link></Button></div>
      </Section>
    </>
  ),
});

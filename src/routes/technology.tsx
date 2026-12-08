import { BrainCircuit } from "lucide-react";
import { createFileRoute } from "@tanstack/react-router";
import { PageHero, Section, PageLinks, meta } from "@/components/site/SiteShell";
import { flow } from "@/lib/site-data";

export const Route = createFileRoute("/technology")({
  head: () => meta("Technology", "The staking architecture behind BITKERN AI: verified deposits, validator allocation and reward accounting."),
  component: Tech,
});

const modules: [string, string][] = [
  ["Validator monitoring", "Tracks validator uptime, performance and slashing events from network data."],
  ["AI-assisted risk alerts", "Flags operational and network risks for review."],
  ["Reward accounting engine", "Reconciles verified reward events to account ledgers."],
  ["Transaction verification", "Matches deposits and withdrawals to on-chain transaction hashes."],
];

function Tech() {
  return (
    <>
      <PageHero eyebrow="Technology" title="Staking architecture" intro="Explore the planned architecture for AI-assisted staking, from verified deposits to reward accounting." />
      <Section>
        <h2 className="mb-8 text-2xl font-semibold">The path from capital to clarity</h2>
        <ol className="grid gap-x-10 gap-y-0 md:grid-cols-2">
          {flow.map(([t, d], i) => (
            <li key={t} className="flex gap-5 border-t py-6"><span className="font-mono text-cyan">0{i + 1}</span><div><p className="font-medium">{t}</p><p className="text-sm text-muted-foreground">{d}</p></div></li>
          ))}
        </ol>
      </Section>
      <Section className="pt-0">
        <h2 className="mb-8 text-2xl font-semibold">System modules</h2>
        <div className="grid gap-4 md:grid-cols-2">
          {modules.map(([t, d]) => (
            <div key={t} className="panel-ai p-6"><BrainCircuit className="mb-5 h-6 w-6 text-primary" /><p className="mb-2 font-medium">{t}</p><p className="text-sm text-muted-foreground">{d}</p></div>
          ))}
        </div>
        <div className="mt-10"><PageLinks /></div>
      </Section>
    </>
  );
}

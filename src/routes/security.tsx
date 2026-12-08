import { ShieldCheck, KeyRound, ScanLine, Fingerprint, FileCheck, TriangleAlert } from "lucide-react";
import { createFileRoute } from "@tanstack/react-router";
import { PageHero, Section, PageLinks, meta } from "@/components/site/SiteShell";

export const Route = createFileRoute("/security")({
  head: () => meta("Security & Risk", "How BITKERN AI approaches wallet safety, account security, access control and risk disclosure."),
  component: () => (
    <>
      <PageHero eyebrow="Security" title="Security and transparency" intro="Trust starts with clear boundaries, verifiable records and an honest view of risk. These are the safeguards planned for Bitkern AI." />
      <Section><div className="mb-12 grid gap-x-12 gap-y-8 md:grid-cols-2">
        {[
          [KeyRound, "Wallet connection", "Wallets connect through standard signing requests. We never ask for seed phrases, private keys or signing credentials."],
          [Fingerprint, "Account security", "Email verification, two-factor authentication and device session management."],
          [ScanLine, "Transaction verification", "Deposits and withdrawals reference on-chain transaction hashes you can verify on public explorers."],
          [ShieldCheck, "Access controls", "Permissions are enforced on the server by role. Administrative actions are logged."],
          [FileCheck, "Audits & monitoring", "No third-party audit has been completed yet. Reports will be published here once available."],
          [TriangleAlert, "Risk disclosure", "Staking carries market, smart-contract, slashing, liquidity and regulatory risks, including total loss."],
        ].map(([Icon, t, d]) => { const I = Icon as typeof ShieldCheck; return <div key={String(t)} className="flex gap-5 border-t pt-6"><I className="h-6 w-6 shrink-0 text-primary" /><div><h2 className="mb-3 text-lg font-medium">{String(t)}</h2><p className="text-sm leading-relaxed text-muted-foreground">{String(d)}</p></div></div>; })}</div><PageLinks />
      </Section>
    </>
  ),
});

import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { ExternalLink, Network } from "lucide-react";
import { PageHero, Section, StatusBadge, meta } from "@/components/site/SiteShell";
import { catalogOptions } from "@/lib/platform";

export const Route = createFileRoute("/networks")({
  head: () => meta("USDT Deposit Networks", "Manual USDT deposit networks: BEP20, ERC20, TRC20 and Solana, with admin-reviewed wallet funding."),
  loader: ({ context }) => context.queryClient.ensureQueryData(catalogOptions),
  component: Networks,
});

function Networks() {
  const { data: { networks } } = useSuspenseQuery(catalogOptions);
  return (
    <>
      <PageHero eyebrow="Networks" title="USDT deposit networks" intro="Fund your Bitkern wallet through an available USDT method. Every transfer is reviewed before crediting your account." />
      <Section className="grid gap-4 md:grid-cols-2">
        {networks.map((n) => (
          <div key={n.name} className="panel-ai p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><div className="flex items-center gap-3"><div className="flex h-11 w-11 items-center justify-center rounded-md border bg-primary/10"><Network className="h-5 w-5 text-primary" /></div><div><h2 className="text-xl font-medium">{n.name}</h2><p className="font-mono text-xs text-muted-foreground">{n.asset}</p></div></div><StatusBadge label="Manual review" tone="muted" /></div>
            <dl className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-x-4 gap-y-3 text-sm">
              <dt className="text-muted-foreground">Identifier</dt><dd className="font-mono text-xs">{n.id}</dd>
              <dt className="text-muted-foreground">Asset</dt><dd>{n.asset}</dd>
              <dt className="text-muted-foreground">Mechanism</dt><dd>{n.mechanism}</dd>
              <dt className="text-muted-foreground">Confirmation</dt><dd>{n.lockup}</dd>
            </dl>
            <Button asChild variant="outline" className="mt-6"><a href={n.explorer} target="_blank" rel="noreferrer">View explorer <ExternalLink /></a></Button>
          </div>
        ))}
      </Section>
    </>
  );
}

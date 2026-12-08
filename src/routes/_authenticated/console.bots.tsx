import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { catalogOptions } from "@/lib/platform";
import { consoleOptions } from "@/lib/console";
import { BotLibrary } from "@/components/console/BotLibrary";
import { RoiCalculator } from "@/components/console/RoiCalculator";
import { Button } from "@/components/ui/button";
import { Layers } from "lucide-react";

export const Route = createFileRoute("/_authenticated/console/bots")({
  loader: ({ context }) => context.queryClient.ensureQueryData(catalogOptions),
  head: () => ({ meta: [
    { title: "Staking bots | Bitkern AI Nano Console" },
    { name: "description", content: "Explore Nexus, Omnichain, Apex and Delta AI staking bots and review your allocation and reward mode." },
    { property: "og:title", content: "Staking bots | Bitkern AI Nano Console" },
    { property: "og:description", content: "Choose an AI staking bot and review allocation terms, principal lock and reward schedules." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: Bots,
});

function Bots() {
  const { data: catalog } = useSuspenseQuery(catalogOptions);
  const { data } = useSuspenseQuery(consoleOptions);
  return <div className="space-y-7">
    <div className="flex flex-wrap items-center justify-between gap-3"><div><h1 className="text-3xl font-semibold">Staking bots</h1><p className="mt-2 text-sm text-muted-foreground">Four architectures. Your allocation. Your choice.</p></div><Button asChild variant="outline"><Link to="/console/positions"><Layers className="h-4 w-4" />Your positions</Link></Button></div>
    <BotLibrary plans={catalog.plans} acceptedTeam={Boolean(data.leader)} adminExempt={data.roles.includes("admin")} />
    <RoiCalculator plans={catalog.plans} />
  </div>;
}
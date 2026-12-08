import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Search } from "lucide-react";
import { leadershipOptions } from "@/lib/leadership.functions";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { ConsoleSection, Empty, Figure } from "./parts";
import { descendants, lineageRate } from "@/lib/leadership";
import { GenerationTree } from "./GenerationTree";
import { AffiliateProgress } from "./AffiliateProgress";

export function AlphaDownline({ userId }: { userId: string }) {
  const { data, isPending, refetch } = useQuery(leadershipOptions);
  const [search, setSearch] = useState("");
  const members = data?.members ?? [];
  const direct = members.filter(m => m.leaderId === userId);
  const network = descendants(members,userId);
  const networkStakers = network.filter(m => m.activeStaker).length;
  return <><ConsoleSection title="Your leadership tree">
    {isPending ? <Empty>Loading your team…</Empty> : data?.status !== "ready" ? <><Empty>Your downline is unavailable right now.</Empty><Button variant="outline" onClick={() => void refetch()}>Retry</Button></> : <>
      <div className="grid gap-4 sm:grid-cols-3"><Figure label="Direct team" value={String(direct.length)}/><Figure label="Whole network" value={String(network.length)}/><Figure label="Current lineage tier" value={`${lineageRate(networkStakers)}%`}/></div>
      <p className="text-xs text-muted-foreground">New referrals made while you are Alpha earn 10% on the member’s first confirmed deposit only. Existing Nano downlines keep their original 5% direct reward.</p>
      <div className="relative max-w-sm"><Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground"/><Input className="pl-9" aria-label="Search your downline" value={search} onChange={e => setSearch(e.target.value)} placeholder="Name or username"/></div>
      <GenerationTree members={members} rootId={userId} search={search}/>
    </>}
  </ConsoleSection>{data?.status === "ready" && <AffiliateProgress directCount={direct.length} networkCount={network.length} directStakers={direct.filter(m => m.activeStaker).length} networkStakers={networkStakers}/>}</>;
}
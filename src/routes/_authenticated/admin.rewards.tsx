import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { adminOptions } from "@/lib/console";
import { reviewAlphaProgrammeAward } from "@/lib/admin.functions";
import { ConsoleSection, Empty, Figure, StatusPill, money, shortDate } from "@/components/console/parts";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/admin/rewards")({
  loader: ({ context }) => context.queryClient.ensureQueryData(adminOptions),
  head: () => ({ meta: [{ title: "Rewards ledger | Bitkern AI Operations" }, { name: "description", content: "Inspect recorded commissions and review administrator-created Alpha programme awards." }, { property: "og:title", content: "Rewards ledger | Bitkern AI Operations" }, { property: "og:description", content: "Reward records and reviewed award decisions." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  component: Rewards,
});

function Rewards() {
  const { data } = useSuspenseQuery(adminOptions);
  const client = useQueryClient();
  const review = useServerFn(reviewAlphaProgrammeAward);
  const [filter, setFilter] = useState("all");
  const [selected, setSelected] = useState<(typeof data.commissions)[number] | null>(null);
  const [decisionReason, setDecisionReason] = useState("");
  const [busy, setBusy] = useState(false);
  const awardCategories = ["milestone", "loyalty", "marketing", "qualitative", "lineage"];
  const isReviewedAward = (c: (typeof data.commissions)[number]) =>
    awardCategories.includes(c.category ?? "") && !c.depositId && Boolean(c.reason);
  const rows = data.commissions.filter(c => filter === "all" || c.status === filter);
  async function decide(approve: boolean) {
    if (!selected || busy) return;
    const reason = decisionReason.trim();
    if (reason.length < 3) { toast.error("Add a decision reason of at least three characters."); return; }
    setBusy(true);
    try {
      const result = await review({ data: { id: selected.id, approve, reason } });
      if (!result.ok) { toast.error(result.message); return; }
      toast.success(result.message);
      setSelected(null);
      setDecisionReason("");
      await Promise.all(["admin-console", "member-console", "admin-withdrawals"].map(key => client.invalidateQueries({ queryKey: [key] })));
    } catch {
      toast.error("The award decision could not be confirmed. Refresh before retrying.");
    } finally { setBusy(false); }
  }
  return <div className="space-y-8">
    <ConsoleSection title="Rewards ledger" action={<Button asChild variant="outline"><Link to="/admin/leadership">Record reviewed Alpha award</Link></Button>}>
      <div className="grid gap-4 sm:grid-cols-3">
        <Figure label="Paid commissions" value={money(data.reports.commissionsPaid)} />
        <Figure label="Pending commissions" value={money(data.reports.commissionsPending)} />
        <Figure label="Reward records" value={String(data.commissions.length)} />
      </div>
    </ConsoleSection>
    <div className="flex flex-wrap gap-2">{["all","pending","eligible","paid","forfeited","reversed"].map(f => <Button key={f} size="sm" className="capitalize" variant={filter === f ? "secondary" : "ghost"} onClick={() => setFilter(f)}>{f}</Button>)}</div>
    {!rows.length ? <Empty>No reward records in this group.</Empty> : <div className="overflow-x-auto border-y"><table className="w-full text-sm"><thead className="bg-surface text-left text-xs text-muted-foreground"><tr>{["Member","Source / reason","Amount","Rate","Status","Recorded","Action"].map(h => <th key={h} className="px-4 py-3">{h}</th>)}</tr></thead><tbody className="divide-y">{rows.map(c => {
      const reviewedAward = isReviewedAward(c);
      return <tr key={c.id}>
        <td className="px-4 py-4 font-medium">{data.members.find(m => m.id === c.memberId)?.name ?? "Member"}</td>
        <td className="max-w-72 px-4 py-4"><p className="capitalize">{(c.category || "commission").replaceAll("_"," ")}</p><p className="mt-1 break-words text-xs text-muted-foreground">{c.depositId ? `Deposit ${c.depositId}` : c.reason || "Historical record"}</p></td>
        <td className="px-4 py-4 font-mono">{money(c.amount,c.asset)}</td>
        <td className="px-4 py-4">{c.rate == null ? "—" : `${c.rate}%`}</td>
        <td className="px-4 py-4"><StatusPill value={c.status} /></td>
        <td className="px-4 py-4 text-xs">{shortDate(c.createdAt)}</td>
        <td className="px-4 py-4">{reviewedAward && c.status === "pending" ? <Button size="sm" variant="outline" onClick={() => {setSelected(c);setDecisionReason("");}}>Review award</Button> : "—"}</td>
      </tr>;
    })}</tbody></table></div>}
    <p className="border-t pt-4 text-xs text-muted-foreground">Approval changes an administrator-reviewed award from pending to eligible earnings; it does not send funds. Members can then request withdrawal through the existing earnings-only process. Rejection marks the award forfeited. Deposit commissions are not affected.</p>
    <Dialog open={Boolean(selected)} onOpenChange={open => {if(!open && !busy) setSelected(null);}}>
      <DialogContent>
        <DialogHeader><DialogTitle>Review Alpha programme award</DialogTitle><DialogDescription>Approval makes this award eligible for the standard earnings withdrawal workflow. No automatic transfer occurs.</DialogDescription></DialogHeader>
        {selected && <div className="space-y-4">
          <div><p className="text-sm font-medium">{data.members.find(m => m.id === selected.memberId)?.name ?? "Member"}</p><p className="mt-1 text-xs capitalize text-muted-foreground">{selected.category?.replaceAll("_"," ")}</p><p className="mt-2 font-mono text-xl">{money(selected.amount,selected.asset)}</p><p className="mt-2 text-sm">{selected.reason}</p></div>
          <label className="block text-sm">Decision reason<Textarea className="mt-2" value={decisionReason} onChange={e => setDecisionReason(e.target.value)} maxLength={1000} disabled={busy} placeholder="Record why this award is approved or rejected" /></label>
          <div className="flex flex-wrap gap-3"><Button disabled={busy} onClick={() => void decide(true)}>Approve award</Button><Button disabled={busy} variant="destructive" onClick={() => void decide(false)}>Reject award</Button></div>
        </div>}
      </DialogContent>
    </Dialog>
  </div>;
}

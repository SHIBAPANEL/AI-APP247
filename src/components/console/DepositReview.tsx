import { useState } from "react";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Check, X, FileText, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { depositOptions } from "@/lib/console";
import { getDepositProof, reviewManualDeposit } from "@/lib/deposits.functions";
import { reviewDepositSchema, type ManualDeposit } from "@/lib/deposits";
import { ConsoleSection, Empty, StatusPill, money, shortDate } from "./parts";

export function DepositReview({ memberName }: { memberName: (id: string) => string }) {
 const { data } = useSuspenseQuery(depositOptions);
 const review = useServerFn(reviewManualDeposit);
 const proof = useServerFn(getDepositProof);
 const client = useQueryClient();
 const [selected, setSelected] = useState<ManualDeposit | null>(null);
 const [reason, setReason] = useState("");
 const [busy, setBusy] = useState(false);
 const [message, setMessage] = useState("");
 const [filter, setFilter] = useState("pending");
 async function refresh() { await Promise.all(["deposit-workspace", "admin-console", "member-console"].map(key => client.invalidateQueries({ queryKey: [key] }))); }
 async function openProof(d: ManualDeposit) {
  const tab = window.open("about:blank", "_blank"); if (tab) tab.opener = null;
  try { const result = await proof({ data: { id: d.id } }); if (result.url && tab) tab.location.href = result.url; else { tab?.close(); toast.error("The receipt couldn't be opened. Check your popup settings."); } }
  catch { tab?.close(); toast.error("The receipt couldn't be opened."); }
 }
 async function decide(approve: boolean) {
  if (!selected || busy) return;
  const input = reviewDepositSchema.safeParse({ id: selected.id, approve, reason });
  if (!input.success) { setMessage("Add a reason of 3–1,000 characters."); return; }
  setBusy(true); setMessage("");
  try { const result = await review({ data: input.data }); if (result.ok) { toast.success(result.message); setSelected(null); await refresh(); } else setMessage(result.message); }
  catch { setMessage("This decision couldn't be saved. Refresh before trying again."); }
  finally { setBusy(false); }
 }
 const rows = data.deposits.filter(d => filter === "all" || d.status === filter);
 return <ConsoleSection title="Deposit submissions" intro="Verify the transfer, amount, USDT token and receiving network before approval." action={<Button aria-label="Refresh deposit submissions" title="Refresh deposit submissions" size="icon" variant="ghost" onClick={() => void refresh()}><RefreshCw className="h-4 w-4" /></Button>}>
  {!data.available ? <p role="alert" className="text-warning">Deposit review is unavailable. Complete the deposit setup first.</p> : <><div className="mb-5 flex flex-wrap gap-2">{[{ key: "pending", label: "Awaiting review" }, { key: "confirmed", label: "Approved" }, { key: "rejected", label: "Rejected" }, { key: "all", label: "All" }].map(f => <Button key={f.key} size="sm" variant={filter === f.key ? "secondary" : "ghost"} onClick={() => setFilter(f.key)}>{f.label}</Button>)}</div>{rows.length === 0 ? <Empty>No deposits in this group.</Empty> : <div className="overflow-x-auto border-y"><table className="w-full text-sm"><thead className="bg-surface text-left text-xs text-muted-foreground"><tr>{["Member", "Amount / network", "Submitted", "Status", "Review"].map(h => <th key={h} className="px-3 py-3">{h}</th>)}</tr></thead><tbody className="divide-y">{rows.map(d => <tr key={d.id}><td className="px-3 py-4 font-medium">{memberName(d.user_id)}</td><td className="px-3 py-4"><p className="font-mono">{money(d.amount, d.asset)}</p><p className="mt-1 text-xs text-muted-foreground">{d.network}</p></td><td className="px-3 py-4 text-xs text-muted-foreground">{shortDate(d.submitted_at ?? d.created_at)}</td><td className="px-3 py-4"><StatusPill value={d.status} /></td><td className="px-3 py-4"><Button size="sm" variant="outline" onClick={() => { setSelected(d); setReason(""); setMessage(""); }}>{d.status === "pending" ? "Review" : "Details"}</Button></td></tr>)}</tbody></table></div>}</>}
  <Dialog open={Boolean(selected)} onOpenChange={open => { if (!open && !busy) setSelected(null); }}><DialogContent className="max-h-[90vh] overflow-y-auto"><DialogHeader><DialogTitle>Deposit review</DialogTitle><DialogDescription>Approval credits the recorded USDT amount once. Confirm actual receipt of funds first.</DialogDescription></DialogHeader>{selected && <div className="space-y-5"><div className="flex items-start justify-between gap-3"><div><p className="font-semibold">{memberName(selected.user_id)}</p><p className="mt-2 font-mono text-2xl text-primary">{money(selected.amount, selected.asset)}</p><p className="mt-1 text-sm">USDT ({selected.network})</p></div><StatusPill value={selected.status} /></div><div className="space-y-3 border-y py-4 text-xs"><p className="text-muted-foreground">Receiving address</p><code className="block break-all">{selected.receiving_address}</code><p className="text-muted-foreground">Transaction hash</p><code className="block break-all">{selected.reference ?? "Not submitted"}</code></div>{selected.proof_ref && <Button variant="outline" onClick={() => void openProof(selected)}><FileText className="h-4 w-4" /> Open private receipt</Button>}{selected.review_reason && <p className="text-sm"><span className="text-muted-foreground">Review reason: </span>{selected.review_reason}</p>}{selected.status === "pending" && <><label className="block text-sm">Decision reason<Textarea className="mt-2" maxLength={1000} value={reason} onChange={e => setReason(e.target.value)} placeholder="Record your verification or rejection reason" /></label>{message && <p role="alert" className="text-sm text-warning">{message}</p>}<div className="flex flex-wrap gap-3"><Button disabled={busy} onClick={() => void decide(true)}><Check className="h-4 w-4" /> Approve deposit</Button><Button disabled={busy} variant="destructive" onClick={() => void decide(false)}><X className="h-4 w-4" /> Reject deposit</Button></div></>}</div>}</DialogContent></Dialog>
 </ConsoleSection>;
}
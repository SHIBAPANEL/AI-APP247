import { useState } from "react";
import { queryOptions, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { getAdminWithdrawals, reviewWithdrawal } from "@/lib/withdrawals.functions";
import { withdrawalReviewSchema, type WithdrawalRecord } from "@/lib/withdrawals";
import { ConsoleSection, Empty, StatusPill, money, shortDate } from "./parts";

export const adminWithdrawalOptions = queryOptions({ queryKey: ["admin-withdrawals"], queryFn: () => getAdminWithdrawals(), staleTime: 0 });
export function WithdrawalReview({ memberName }: { memberName: (id: string) => string }) {
  const { data } = useSuspenseQuery(adminWithdrawalOptions);
  const client = useQueryClient(); const review = useServerFn(reviewWithdrawal);
  const [selected, setSelected] = useState<WithdrawalRecord | null>(null);
  const [reason, setReason] = useState(""); const [reference, setReference] = useState(""); const [message, setMessage] = useState(""); const [busy, setBusy] = useState(false);
  async function decide(action: "approve" | "reject" | "complete") {
    if (!selected || busy) return;
    const input = withdrawalReviewSchema.safeParse({ id: selected.id, network: selected.network, action, reason, reference });
    if (!input.success) { setMessage(input.error.issues[0]?.message ?? "Check your decision."); return; }
    setBusy(true); setMessage("");
    try { const result = await review({ data: input.data }); if (!result.ok) { setMessage(result.message); return; } toast.success(result.message); setSelected(null); await Promise.all(["admin-withdrawals", "admin-console", "member-console", "withdrawal-workspace"].map(key => client.invalidateQueries({ queryKey: [key] }))); }
    catch { setMessage("The decision couldn't be confirmed. Refresh before retrying."); } finally { setBusy(false); }
  }
  return <ConsoleSection title="Withdrawal requests" intro="Review earnings-only requests, send USDT manually, then record the payout transaction.">
    {!data.ready ? <p role="alert" className="text-warning">Withdrawal review is unavailable.</p> : data.rows.length === 0 ? <Empty>No withdrawal requests yet.</Empty> : <div className="overflow-x-auto border-y"><table className="w-full text-sm"><thead className="bg-surface text-left text-xs text-muted-foreground"><tr>{["Member", "Amount / network", "Requested", "Status", "Review"].map(h => <th key={h} className="px-3 py-3">{h}</th>)}</tr></thead><tbody className="divide-y">{data.rows.map(w => <tr key={w.id}><td className="px-3 py-4">{memberName(w.user_id)}</td><td className="px-3 py-4"><p className="font-mono">{money(w.amount)}</p><p className="text-xs text-muted-foreground">{w.network}</p></td><td className="px-3 py-4">{shortDate(w.created_at)}</td><td className="px-3 py-4"><StatusPill value={w.status} /></td><td className="px-3 py-4"><Button size="sm" variant="outline" onClick={() => { setSelected(w); setReason(""); setReference(""); setMessage(""); }}>Details</Button></td></tr>)}</tbody></table></div>}
    <Dialog open={Boolean(selected)} onOpenChange={open => { if (!open && !busy) setSelected(null); }}><DialogContent><DialogHeader><DialogTitle>Withdrawal review</DialogTitle><DialogDescription>Approval reserves earnings; completion records an external payout, not an automatic transfer.</DialogDescription></DialogHeader>{selected && <div className="space-y-4"><p className="font-semibold">{memberName(selected.user_id)}</p><p className="font-mono text-2xl text-primary">{money(selected.amount)} · {selected.network}</p><StatusPill value={selected.status} /><p className="text-xs text-muted-foreground">Receiving wallet</p><code className="block break-all text-xs">{selected.address}</code>{selected.reference && <p className="break-all font-mono text-xs">Payout: {selected.reference}</p>}{selected.review_reason && <p className="text-sm">{selected.review_reason}</p>}{["requested", "approved"].includes(selected.status) && <><label className="block text-sm">Review reason<Textarea className="mt-2" value={reason} disabled={busy} onChange={e => setReason(e.target.value)} maxLength={1000} /></label>{selected.status === "approved" && <label className="block text-sm">Payout transaction hash<Input className="mt-2 font-mono text-xs" value={reference} disabled={busy} onChange={e => setReference(e.target.value)} maxLength={100} /></label>}{message && <p role="alert" className="text-sm text-warning">{message}</p>}<div className="flex flex-wrap gap-3"><Button disabled={busy} onClick={() => void decide(selected.status === "requested" ? "approve" : "complete")}>{selected.status === "requested" ? "Approve withdrawal" : "Confirm payout completed"}</Button><Button disabled={busy} variant="destructive" onClick={() => void decide("reject")}>Reject withdrawal</Button></div></>}</div>}</DialogContent></Dialog>
  </ConsoleSection>;
}
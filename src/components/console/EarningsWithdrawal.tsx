import { useState, type FormEvent } from "react";
import { useQueryClient, useSuspenseQuery, queryOptions } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowUpFromLine, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { getWithdrawalWorkspace, requestWithdrawal } from "@/lib/withdrawals.functions";
import { withdrawalSchema } from "@/lib/withdrawals";
import { depositNetworks, networkLabels, type DepositNetwork } from "@/lib/deposits";
import { money } from "./parts";

export const withdrawalOptions = queryOptions({ queryKey: ["withdrawal-workspace"], queryFn: () => getWithdrawalWorkspace(), staleTime: 0 });
export function EarningsWithdrawal() {
  const { data } = useSuspenseQuery(withdrawalOptions);
  const client = useQueryClient();
  const submit = useServerFn(requestWithdrawal);
  const [network, setNetwork] = useState<DepositNetwork>("BEP20");
  const [amount, setAmount] = useState("");
  const [address, setAddress] = useState("");
  const [id, setId] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function send(event: FormEvent) {
    event.preventDefault(); if (busy) return;
    const requestId = id || crypto.randomUUID(); setId(requestId);
    const input = withdrawalSchema.safeParse({ id: requestId, amount: Number(amount), network, address });
    if (!input.success) { setMessage(input.error.issues[0]?.message ?? "Check your withdrawal details."); return; }
    setBusy(true); setMessage("");
    try {
      const result = await submit({ data: input.data });
      if (!result.ok) { setMessage(result.message); return; }
      toast.success(result.message); setId(""); setAmount(""); setAddress("");
      await Promise.all(["withdrawal-workspace", "member-console", "admin-console", "admin-withdrawals"].map(key => client.invalidateQueries({ queryKey: [key] })));
    } catch { setMessage("We couldn't confirm your request. Retry the same details to avoid a duplicate."); }
    finally { setBusy(false); }
  }
  return <section id="withdrawals" className="scroll-mt-24 space-y-5 border-y py-7">
    <header><h2 className="flex items-center gap-2 text-2xl font-semibold"><ArrowUpFromLine className="h-6 w-6 text-primary" /> Withdraw earnings</h2><p className="mt-2 text-sm text-muted-foreground">Available for withdrawal</p><p className="mt-1 font-mono text-3xl font-semibold text-primary">{data.ready ? money(data.available) : "—"}</p></header>
    {!data.ready ? <p role="alert" className="text-warning">Withdrawals need to be set up. Please contact the Bitkern team.</p> : !data.eligible ? <p className="text-sm text-warning">An active account and approved identity are required before withdrawing.</p> : <form onSubmit={send} className="grid gap-5 sm:grid-cols-2">
      <label className="text-sm">Network<Select value={network} onValueChange={v => setNetwork(v as DepositNetwork)} disabled={busy}><SelectTrigger className="mt-2"><SelectValue /></SelectTrigger><SelectContent>{depositNetworks.map(n => <SelectItem value={n} key={n}>USDT ({n}) · {networkLabels[n]}</SelectItem>)}</SelectContent></Select></label>
      <label className="text-sm">Amount (USDT)<Input className="mt-2" type="number" required min="10" step="0.00000001" max={data.available} value={amount} disabled={busy} onChange={e => setAmount(e.target.value)} placeholder="10.00" /></label>
      <label className="text-sm sm:col-span-2">Your receiving wallet address<Input className="mt-2 font-mono text-xs" required maxLength={120} value={address} disabled={busy} onChange={e => setAddress(e.target.value)} placeholder={`Your ${network} USDT address`} /></label>
      <div className="sm:col-span-2"><p className="mb-4 flex items-start gap-2 text-xs text-muted-foreground"><ShieldCheck className="h-4 w-4 shrink-0 text-primary" /> Earnings only. Deposits and locked principal cannot be withdrawn. Requests reserve earnings until the admin team completes or rejects the payout.</p><Button disabled={busy || data.available < 10} type="submit"><ArrowUpFromLine className="h-4 w-4" />{busy ? "Submitting…" : "Request withdrawal"}</Button></div>
    </form>}{message && <p role="alert" className="text-sm text-warning">{message}</p>}
  </section>;
}

import { useState, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { QRCodeSVG } from "qrcode.react";
import { ArrowDownToLine, Copy, FileCheck2, ShieldCheck, Upload, Wallet, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { depositOptions } from "@/lib/console";
import { submitDepositProof } from "@/lib/deposits.functions";
import { createDepositSchema, minimumDepositAmount, networkLabels, proofFileError, validTransaction, type DepositNetwork } from "@/lib/deposits";
import { money } from "./parts";
import { cn } from "@/lib/utils";
import { receiptUploadError } from "@/lib/storage-errors";

type Draft = { id: string; network: DepositNetwork; amount: number; version: number; receiving_address: string };

export function ManualDeposits({ userId }: { userId: string }) {
 const { data } = useSuspenseQuery(depositOptions);
 const queryClient = useQueryClient();
 const submit = useServerFn(submitDepositProof);
 const [network, setNetwork] = useState<DepositNetwork>("BEP20");
 const [amount, setAmount] = useState("");
 const [active, setActive] = useState<Draft | null>(null);
 const [reference, setReference] = useState("");
 const [file, setFile] = useState<File | null>(null);
 const [proofPath, setProofPath] = useState("");
 const [busy, setBusy] = useState(false);
 const [message, setMessage] = useState("");
 const selected = data.wallets.find(w => w.network === network && w.enabled);
 async function refresh() { await Promise.all([queryClient.invalidateQueries({ queryKey: ["deposit-workspace"] }), queryClient.invalidateQueries({ queryKey: ["member-console"] })]); }
 async function start(event: FormEvent) {
  event.preventDefault(); if (busy || !selected) return;
  const input = createDepositSchema.safeParse({ network, amount: Number(amount), version: selected.version });
  if (!input.success) { setMessage(input.error.issues[0]?.message ?? "Minimum deposit is 20 USDT."); return; }
  setActive({ id: crypto.randomUUID(), network: selected.network, amount: input.data.amount, version: selected.version, receiving_address: selected.address }); setReference(""); setFile(null); setProofPath(""); setMessage("");
 }
 async function send(event: FormEvent) {
  event.preventDefault(); if (busy || !active || !file) return;
  const invalid = proofFileError(file); if (invalid || !validTransaction(active.network, reference.trim())) { setMessage(invalid || "Enter the full transaction hash for this network."); return; }
  setBusy(true); setMessage("");
  try {
   let path = proofPath;
   if (!path) {
    const extension = file.type === "application/pdf" ? "pdf" : file.type === "image/png" ? "png" : "jpg";
    path = `${userId}/${active.id}/${crypto.randomUUID()}.${extension}`;
    const { error } = await supabase.storage.from("deposit-proofs").upload(path, file, { upsert: false, contentType: file.type });
    if (error) { setMessage(receiptUploadError(error)); return; }
    setProofPath(path);
   }
   const result = await submit({ data: { id: active.id, network: active.network, amount: active.amount, version: active.version, reference: reference.trim(), proofRef: path } });
   if (!result.ok) { setMessage(result.message); return; }
   toast.success(result.message); setActive(null); setFile(null); setProofPath(""); await refresh();
  } catch { setMessage("Your deposit couldn't be submitted. Your transfer is not yet credited; retry this deposit."); }
  finally { setBusy(false); }
 }
 return <section className="space-y-6 border-y py-7">
  <header className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="flex items-center gap-2 text-2xl font-semibold"><ArrowDownToLine className="h-6 w-6 text-primary" /> Fund your wallet</h2><p className="mt-2 text-sm text-muted-foreground">Transfer USDT. Upload your receipt. Await approval.</p></div><Button variant="ghost" size="icon" title="Refresh deposits" aria-label="Refresh deposits" onClick={() => void refresh()}><RefreshCw className="h-4 w-4" /></Button></header>
  {!data.available ? <p role="alert" className="text-warning">Deposit setup is unavailable. Please contact the Bitkern team before sending funds.</p> : !data.eligible ? <div className="border-l-2 border-primary bg-primary/5 p-5"><ShieldCheck className="mb-3 h-7 w-7 text-primary" /><h3 className="font-semibold">Finish your account setup</h3><p className="mt-2 text-sm text-muted-foreground">An active team and approved identity are required before depositing.</p><div className="mt-4 flex flex-wrap gap-3"><Button asChild variant="outline"><Link to="/console/referrals">Join a team</Link></Button><Button asChild><Link to="/console/kyc">Verify identity</Link></Button></div></div> : <>
  <ol className="grid grid-cols-3 border-b pb-5 text-xs sm:text-sm">{["Select method", "Transfer USDT", "Submit receipt"].map((label, i) => <li key={label} className="flex items-center gap-2"><span className={cn("grid h-7 w-7 shrink-0 place-items-center rounded-full border font-mono", i === 0 || active ? "bg-primary/10 text-primary border-primary/30" : "text-muted-foreground")}>{i + 1}</span><span>{label}</span></li>)}</ol>
  {!active ? <form onSubmit={start} className="space-y-5"><div className="grid grid-cols-2 gap-3 md:grid-cols-4">{data.wallets.filter(w => w.enabled).map(w => <Button key={w.network} type="button" variant="outline" onClick={() => setNetwork(w.network)} className={cn("h-auto min-h-24 flex-col items-start gap-2 p-4", network === w.network && "border-primary bg-primary/5")}><Wallet className="h-5 w-5 text-primary" /><span>USDT ({w.network})</span><span className="text-xs text-muted-foreground">{networkLabels[w.network]}</span></Button>)}</div>{!selected ? <p className="text-sm text-warning">Select an available deposit network.</p> : <div className="flex flex-col gap-4 sm:flex-row sm:items-end"><label className="block flex-1 text-sm">Amount (USDT)<Input type="number" min={minimumDepositAmount} step="0.00000001" max="1000000000" required value={amount} onChange={e => setAmount(e.target.value)} className="mt-2" placeholder="20.00" aria-describedby="deposit-minimum" /><span id="deposit-minimum" className="mt-2 block text-xs text-muted-foreground">Minimum deposit: 20 USDT</span></label><Button type="submit" disabled={busy}>Continue to transfer</Button></div>}</form> : <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
  <div className="space-y-4"><div className="flex flex-wrap justify-between gap-2"><div><p className="text-xs text-muted-foreground">Send exactly</p><p className="mt-1 font-mono text-2xl font-semibold text-primary">{money(active.amount, "USDT")}</p></div><p className="text-sm font-medium">USDT ({active.network})</p></div><div className="flex justify-center py-3"><div className="rounded-lg border bg-qr-surface p-4"><QRCodeSVG value={active.receiving_address ?? ""} size={168} bgColor="var(--qr-surface)" fgColor="var(--qr-ink)" /></div></div><p className="text-xs text-muted-foreground">Receiving address</p><div className="flex items-start gap-2 rounded-lg border bg-surface p-3"><code className="min-w-0 flex-1 break-all text-xs leading-6">{active.receiving_address}</code><Button type="button" size="icon" variant="ghost" title="Copy receiving address" aria-label="Copy receiving address" onClick={() => { if (active.receiving_address) void navigator.clipboard.writeText(active.receiving_address).then(() => toast.success("Address copied.")).catch(() => toast.error("Copy the address manually.")); }}><Copy className="h-4 w-4" /></Button></div><p className="border-l-2 border-warning bg-warning/5 p-3 text-xs text-warning">Send only USDT on {active.network}. Sending another asset or using another network may permanently lose funds. {active.network === "SOL" && "Do not send native SOL."}</p><p className="text-xs text-muted-foreground">Nothing is recorded until you submit your transaction hash and receipt.</p></div>
  <form onSubmit={send} className="space-y-5"><h3 className="text-lg font-semibold">Already transferred?</h3><label className="block text-sm">Transaction hash<Input required maxLength={100} value={reference} onChange={e => setReference(e.target.value)} className="mt-2 font-mono text-xs" placeholder="Paste the transaction hash" /></label><label className="block rounded-lg border border-dashed bg-surface/50 p-5"><span className="flex items-center gap-2 text-sm font-medium"><Upload className="h-5 w-5 text-cyan" /> Transfer receipt</span><span className="mt-2 block text-xs text-muted-foreground">JPG, PNG or PDF · Up to 10 MB</span><Input className="mt-4 h-auto max-w-full text-xs" aria-label="Transfer receipt" type="file" accept="image/jpeg,image/png,application/pdf" disabled={busy} onChange={e => { setFile(e.target.files?.[0] ?? null); setProofPath(""); }} /></label><p className="text-xs text-muted-foreground">Admin checks the actual USDT transfer before crediting your wallet. A receipt alone is not approval.</p><Button className="w-full" type="submit" disabled={busy || !file}><FileCheck2 className="h-4 w-4" />{busy ? "Submitting…" : "Submit deposit for approval"}</Button><Button type="button" variant="ghost" disabled={busy} onClick={() => { setActive(null); setMessage(""); }}>Back to deposits</Button></form>
  </div>}
  {message && <p role="alert" className="text-sm text-warning">{message}</p>}
  </>}
  <div className="flex items-center gap-2 text-xs text-muted-foreground"><ShieldCheck className="h-4 w-4 text-primary" /> Private receipts · Admin-reviewed funding</div>
 </section>;
}
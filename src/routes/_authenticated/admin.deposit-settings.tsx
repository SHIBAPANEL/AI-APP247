import { createFileRoute } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { ShieldCheck, Save, Wallet } from "lucide-react";
import { toast } from "sonner";
import { depositOptions } from "@/lib/console";
import { saveDepositWallet } from "@/lib/deposits.functions";
import { depositNetworks, networkLabels, walletSettingsSchema, type DepositWallet } from "@/lib/deposits";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";

export const Route = createFileRoute("/_authenticated/admin/deposit-settings")({
 loader: ({ context }) => context.queryClient.ensureQueryData(depositOptions),
 head: () => ({ meta: [{ title: "Deposit accounts | Bitkern AI Operations" }, { name: "description", content: "Secure receiving wallet settings for manual USDT deposits." }, { property: "og:title", content: "Deposit accounts | Bitkern AI Operations" }, { property: "og:description", content: "Admin-managed USDT receiving addresses and deposit availability." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
 component: DepositSettings,
});
function DepositSettings() {
 const { data } = useSuspenseQuery(depositOptions);
 return <div className="space-y-8"><header className="border-b pb-6"><p className="mb-3 flex items-center gap-2 text-xs uppercase text-primary"><ShieldCheck className="h-4 w-4" /> Deposit accounts</p><h1 className="text-3xl font-semibold">Receiving wallets</h1><p className="mt-3 text-sm text-muted-foreground">Only administrators can change these addresses. Every change is recorded; existing deposits keep their saved destination.</p></header>{!data.available ? <p role="alert" className="text-warning">Deposit account settings are unavailable. Complete the deposit setup before accepting transfers.</p> : !data.admin ? <p role="alert">Admin access required.</p> : <div className="grid gap-x-8 gap-y-10 md:grid-cols-2">{depositNetworks.map(network => { const wallet = data.wallets.find(w => w.network === network) ?? { network, address: "", instructions: "", asset: "USDT", enabled: false, version: 0 }; return <WalletEditor key={`${network}-${wallet.version}`} wallet={wallet} />; })}</div>}</div>;
}
function WalletEditor({ wallet }: { wallet: DepositWallet }) {
 const save = useServerFn(saveDepositWallet);
 const client = useQueryClient();
 const [address, setAddress] = useState(wallet.address);
 const [instructions, setInstructions] = useState(wallet.instructions);
 const [enabled, setEnabled] = useState(wallet.enabled);
 const [busy, setBusy] = useState(false);
 const [message, setMessage] = useState("");
 return <form className="space-y-5 border-b pb-8" onSubmit={async e => { e.preventDefault(); if (busy) return; const parsed = walletSettingsSchema.safeParse({ network: wallet.network, address, enabled, instructions, version: wallet.version }); if (!parsed.success) { setMessage("Check the address and settings for this network."); return; } if (!window.confirm(`Save ${wallet.network} receiving wallet ${parsed.data.address}? Verify every character before confirming.`)) return; setBusy(true); setMessage(""); try { const result = await save({ data: parsed.data }); if (result.ok) { toast.success(result.message); await client.invalidateQueries({ queryKey: ["deposit-workspace"] }); } else setMessage(result.message); } catch { setMessage("These settings couldn't be saved."); } finally { setBusy(false); } }}><div className="flex items-center justify-between gap-3"><h2 className="flex items-center gap-2 text-lg font-semibold"><Wallet className="h-5 w-5 text-primary" /> USDT ({wallet.network})</h2><Switch aria-label={`Enable ${wallet.network} deposits`} checked={enabled} onCheckedChange={setEnabled} disabled={busy} /></div><p className="text-xs text-muted-foreground">{networkLabels[wallet.network]} · {enabled ? "Accepting deposits" : "Deposits paused"}</p><label className="block text-sm">Receiving address<Input className="mt-2 font-mono text-xs" value={address} maxLength={120} required onChange={e => setAddress(e.target.value)} /></label><label className="block text-sm">Transfer instructions<Textarea className="mt-2" value={instructions} maxLength={1000} onChange={e => setInstructions(e.target.value)} /></label>{message && <p role="alert" className="text-sm text-warning">{message}</p>}<Button type="submit" disabled={busy}><Save className="h-4 w-4" />{busy ? "Saving…" : "Save wallet"}</Button></form>;
}
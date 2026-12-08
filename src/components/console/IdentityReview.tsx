import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Check, X, FileCheck2, RefreshCw, Search, Clock3, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { adminOptions } from "@/lib/console";
import { getIdentityDocument, reviewIdentity } from "@/lib/admin.functions";
import { identityReviewPending, identityReviewSchema } from "@/lib/admin-operations";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { ConsoleSection, Empty, Figure, StatusPill, shortDate } from "./parts";
import type { AdminSnapshot } from "@/lib/console-types";

type Identity = NonNullable<AdminSnapshot["identities"]>[number];
export function IdentityReview() {
 const { data, refetch } = useSuspenseQuery(adminOptions);
 const client = useQueryClient();
 const review = useServerFn(reviewIdentity), getDocument = useServerFn(getIdentityDocument);
 const [filter, setFilter] = useState("pending"), [search, setSearch] = useState("");
 const [selected, setSelected] = useState<Identity | null>(null), [reason, setReason] = useState("");
 const [busy, setBusy] = useState(false), [message, setMessage] = useState("");
 const [documents, setDocuments] = useState<{ frontUrl: string | null; selfieUrl: string | null } | null>(null);
 const [documentsLoading, setDocumentsLoading] = useState(false);
 const [documentsMessage, setDocumentsMessage] = useState("");
 const identities = (data.identities ?? []).filter(k => data.members.find(m => m.id === k.userId)?.role !== "admin");
 const member = (id: string) => data.members.find(m => m.id === id);
 const rows = identities.filter(k => (filter === "all" || (filter === "pending" ? identityReviewPending(k.status) : k.status === filter)) && `${member(k.userId)?.name} ${member(k.userId)?.username}`.toLowerCase().includes(search.toLowerCase()));
 async function openDocument() {
  if (!selected || documentsLoading) return;
  setDocumentsLoading(true);
  setDocuments(null);
  setDocumentsMessage("");
  try {
   const result = await getDocument({ data: { userId: selected.userId } });
   setDocuments({ frontUrl: result.frontUrl, selfieUrl: result.selfieUrl });
   if (!result.frontUrl || !result.selfieUrl) setDocumentsMessage(result.message || "One or both verification images could not be loaded.");
  } catch {
   setDocumentsMessage("The identity images could not be loaded. Refresh and try again.");
  } finally {
   setDocumentsLoading(false);
  }
 }
 async function decide(status: "approved" | "rejected" | "under_review") {
  if (!selected || busy) return;
  const parsed = identityReviewSchema.safeParse({ userId: selected.userId, status, reason, expectedSubmittedAt: selected.submittedAt });
  if (!parsed.success) { setMessage("Add a decision reason of 3–1,000 characters. A submitted document is required."); return; }
  setBusy(true); setMessage("");
  try { const result = await review({ data: parsed.data }); if (result.ok) { setSelected(null); toast.success(result.message); await Promise.all(["admin-console", "member-console", "deposit-workspace"].map(key => client.invalidateQueries({ queryKey: [key] }))); } else setMessage(result.message); }
  catch { setMessage("The decision could not be saved. Refresh and try again."); } finally { setBusy(false); }
 }
 return <div className="space-y-8">
  <ConsoleSection title="Verification & activation" action={<Button variant="outline" onClick={() => void refetch()}><RefreshCw className="h-4 w-4" />Refresh</Button>}>
   <div className="grid gap-4 sm:grid-cols-3"><Figure label="Awaiting review" value={String(identities.filter(k => identityReviewPending(k.status)).length)} /><Figure label="Verified identities" value={String(identities.filter(k => k.status === "approved").length)} /><Figure label="Active accounts" value={String(data.members.filter(m => m.status === "active").length)} /></div>
  </ConsoleSection>
  <ConsoleSection title="Identity submissions">
   <div className="flex flex-wrap items-center justify-between gap-4"><div className="flex flex-wrap gap-2">{["pending", "approved", "rejected", "all"].map(f => <Button size="sm" key={f} variant={filter === f ? "secondary" : "ghost"} onClick={() => setFilter(f)}>{f === "pending" ? "Awaiting review" : f === "approved" ? "Verified" : f === "rejected" ? "Rejected" : "All submissions"}</Button>)}</div><div className="relative"><Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" /><Input aria-label="Search identity submissions" placeholder="Name or username" value={search} onChange={e => setSearch(e.target.value)} className="pl-9" /></div></div>
   {!rows.length ? <Empty>No identity submissions in this group.</Empty> : <div className="overflow-x-auto border-y"><table className="w-full text-sm"><thead className="bg-surface text-left text-xs text-muted-foreground"><tr>{["Member", "Submitted", "Verification", "Account", "Decision"].map(h => <th key={h} className="px-4 py-3">{h}</th>)}</tr></thead><tbody className="divide-y">{rows.map(k => <tr key={k.id}><td className="px-4 py-4"><p className="font-medium">{member(k.userId)?.name ?? "Member"}</p><p className="text-xs text-muted-foreground">@{member(k.userId)?.username}</p></td><td className="px-4 py-4 text-xs">{k.submittedAt ? shortDate(k.submittedAt) : "Not submitted"}</td><td className="px-4 py-4"><StatusPill value={k.status} /></td><td className="px-4 py-4"><StatusPill value={member(k.userId)?.status ?? "unknown"} /></td><td className="px-4 py-4"><Button variant="outline" size="sm" onClick={() => { setSelected(k); setReason(""); setMessage(""); setDocuments(null); setDocumentsMessage(""); }}><FileCheck2 className="h-4 w-4" />{identityReviewPending(k.status) ? "Review" : "Details"}</Button></td></tr>)}</tbody></table></div>}
  </ConsoleSection>
  <section className="flex flex-wrap items-center justify-between gap-4 border-y py-5"><div className="flex items-center gap-3"><ShieldCheck className="h-6 w-6 text-primary" /><div><h2 className="font-semibold">Account access</h2><p className="mt-1 text-xs text-muted-foreground">{data.members.filter(m => m.status !== "active").length} suspended or banned accounts</p></div></div><Button asChild variant="outline"><Link to="/admin/members">Manage account activation</Link></Button></section>
  <Dialog open={Boolean(selected)} onOpenChange={open => { if (!open && !busy) setSelected(null); }}><DialogContent className="max-h-[92dvh] w-[min(96vw,1100px)] max-w-5xl overflow-y-auto"><DialogHeader><DialogTitle>Identity review</DialogTitle><DialogDescription>Inspect the private document and record your verification decision. Account access is managed separately.</DialogDescription></DialogHeader>{selected && <div className="space-y-5"><div className="flex justify-between gap-3"><div><p className="font-semibold">{member(selected.userId)?.name}</p><p className="text-xs text-muted-foreground">@{member(selected.userId)?.username}</p></div><StatusPill value={selected.status} /></div><dl className="grid grid-cols-2 gap-4 border-y py-4 text-xs"><div><dt className="text-muted-foreground">Submitted</dt><dd className="mt-1">{selected.submittedAt ? shortDate(selected.submittedAt) : "—"}</dd></div><div><dt className="text-muted-foreground">Reviewed</dt><dd className="mt-1">{selected.reviewedAt ? shortDate(selected.reviewedAt) : "—"}</dd></div></dl><Button variant="outline" disabled={!selected.hasDocument || documentsLoading} onClick={() => void openDocument()}><FileCheck2 className="h-4 w-4" />{documentsLoading ? "Loading both images…" : documents ? "Reload verification images" : "View both verification images"}</Button>
 {documents && <div className="grid gap-5 md:grid-cols-2">
  <section className="min-w-0 space-y-2"><h3 className="text-sm font-semibold">1. Front of government-issued ID</h3>{documents.frontUrl ? selected && (documents.frontUrl.toLowerCase().includes(".pdf") ? <iframe title="Front of identity document" src={documents.frontUrl} className="h-[min(65vh,620px)] w-full rounded-lg border bg-white" /> : <a href={documents.frontUrl} target="_blank" rel="noreferrer"><img src={documents.frontUrl} alt="Front of government-issued ID" className="max-h-[620px] w-full rounded-lg border bg-black/5 object-contain" /></a>) : <p className="rounded-lg border border-dashed p-6 text-sm text-muted-foreground">Front ID image is unavailable.</p>}</section>
  <section className="min-w-0 space-y-2"><h3 className="text-sm font-semibold">2. Photo holding the same ID</h3>{documents.selfieUrl ? <a href={documents.selfieUrl} target="_blank" rel="noreferrer"><img src={documents.selfieUrl} alt="Member holding their government-issued ID" className="max-h-[620px] w-full rounded-lg border bg-black/5 object-contain" /></a> : <p className="rounded-lg border border-dashed p-6 text-sm text-muted-foreground">Holding-ID photo is unavailable.</p>}</section>
 </div>}
 {documentsMessage && <p role="alert" className="text-sm text-warning">{documentsMessage}</p>}
 {selected.reviewReason && <p className="border-l-2 border-primary pl-3 text-sm">{selected.reviewReason}</p>}{identityReviewPending(selected.status) && <><label className="block text-sm">Decision reason <span className="text-destructive">*</span><Textarea value={reason} required minLength={3} maxLength={1000} onChange={e => setReason(e.target.value)} placeholder="Explain why you are approving, rejecting, or keeping this verification under review." className="mt-2" /><span className="mt-1 block text-xs text-muted-foreground">Required. Enter at least 3 characters before recording a decision.</span></label>{message && <p role="alert" className="text-sm text-warning">{message}</p>}<div className="flex flex-wrap gap-2"><Button disabled={busy || !selected.hasDocument || reason.trim().length < 3} onClick={() => void decide("approved")}><Check className="h-4 w-4" />Verify identity</Button><Button disabled={busy || reason.trim().length < 3} variant="destructive" onClick={() => void decide("rejected")}><X className="h-4 w-4" />Reject</Button><Button disabled={busy || reason.trim().length < 3} variant="outline" onClick={() => void decide("under_review")}><Clock3 className="h-4 w-4" />Under review</Button></div></>}</div>}</DialogContent></Dialog>
 </div>;
}
import { useEffect, useRef, useState, type FormEvent, type RefObject } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Upload, ShieldCheck, LockKeyhole, ScanFace, FileCheck2, CreditCard, Check, Clock3, FileText, X } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { submitIdentity } from "@/lib/console.functions";
import { kycFileError, kycSelfieFileError } from "@/lib/account-setup";
import { Button } from "@/components/ui/button";
import { StatusPill } from "./parts";
import { cn } from "@/lib/utils";
import { documentUploadError } from "@/lib/storage-errors";

type UploadKind = "front" | "selfie";
export function KycSubmission({ userId, status, reviewReason = "" }: { userId: string; status: string; reviewReason?: string }) {
  const submit = useServerFn(submitIdentity);
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [frontFile, setFrontFile] = useState<File | null>(null);
  const [selfieFile, setSelfieFile] = useState<File | null>(null);
  const [message, setMessage] = useState("");
  const [frontPreview, setFrontPreview] = useState("");
  const [selfiePreview, setSelfiePreview] = useState("");
  const [dragging, setDragging] = useState<UploadKind | null>(null);
  const [uploadedPaths, setUploadedPaths] = useState<{ front: string; selfie: string }>({ front: "", selfie: "" });
  const frontInput = useRef<HTMLInputElement>(null);
  const selfieInput = useRef<HTMLInputElement>(null);
  const locked = ["approved", "submitted", "under_review"].includes(status);
  const approved = status === "approved";

  useEffect(() => {
    if (!frontFile || !frontFile.type.startsWith("image/") || kycFileError(frontFile)) { setFrontPreview(""); return; }
    const url = URL.createObjectURL(frontFile);
    setFrontPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [frontFile]);
  useEffect(() => {
    if (!selfieFile || !selfieFile.type.startsWith("image/") || kycSelfieFileError(selfieFile)) { setSelfiePreview(""); return; }
    const url = URL.createObjectURL(selfieFile);
    setSelfiePreview(url);
    return () => URL.revokeObjectURL(url);
  }, [selfieFile]);

  function selectFile(side: UploadKind, selected: File | null) {
    if (side === "front") setFrontFile(selected); else setSelfieFile(selected);
    setUploadedPaths(previous => ({ ...previous, [side]: "" }));
    setMessage(selected ? side === "selfie" ? kycSelfieFileError(selected) : kycFileError(selected) : "");
  }

  async function uploadSide(file: File, side: UploadKind, userId: string) {
    const existing = uploadedPaths[side];
    if (existing) return existing;
    const extension = file.type === "application/pdf" ? "pdf" : file.type === "image/png" ? "png" : "jpg";
    const path = `${userId}/${crypto.randomUUID()}-${side}.${extension}`;
    const uploaded = await supabase.storage.from("kyc-documents").upload(path, file, { contentType: file.type, upsert: false });
    if (uploaded.error) throw new Error(documentUploadError(uploaded.error));
    setUploadedPaths(previous => ({ ...previous, [side]: path }));
    return path;
  }

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!frontFile || !selfieFile || locked || busy) return;
    const frontError = kycFileError(frontFile), selfieError = kycSelfieFileError(selfieFile);
    if (frontError || selfieError) { setMessage(frontError || selfieError); return; }
    setBusy(true); setMessage("");
    try {
      const { data: identity, error: identityError } = await supabase.auth.getUser();
      if (identityError || !identity.user || identity.user.id !== userId) {
        setMessage("Your sign-in has expired or changed. Sign in again before uploading your documents."); return;
      }
      const [frontPath, selfiePath] = await Promise.all([
        uploadSide(frontFile, "front", identity.user.id),
        uploadSide(selfieFile, "selfie", identity.user.id),
      ]);
      const result = await submit({ data: { frontDocumentRef: frontPath, selfieDocumentRef: selfiePath } });
      if (!result.ok) { setMessage(result.message); return; }
      setFrontFile(null); setSelfieFile(null);
      setUploadedPaths({ front: "", selfie: "" });
      if (frontInput.current) frontInput.current.value = "";
      if (selfieInput.current) selfieInput.current.value = "";
      toast.success(result.message);
      await queryClient.invalidateQueries({ queryKey: ["member-console"] });
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Your identity submission couldn't be completed. Please try again.");
    } finally { setBusy(false); }
  }

  function uploadCard(side: UploadKind, file: File | null, preview: string, input: RefObject<HTMLInputElement | null>) {
    const label = side === "front" ? "Front of ID" : "Photo holding your ID";
    return <div className="space-y-3">
      <div><h3 className="text-sm font-semibold">{label} <span className="text-destructive">*</span></h3><p className="mt-1 text-xs text-muted-foreground">{side === "front" ? "A clear, readable image of the front of your ID" : "A clear photo of your face while holding the same ID, with the ID details visible"}</p></div>
      <input ref={input} id={`identity-${side}`} aria-label={label} className="sr-only" type="file" accept={side === "front" ? "image/jpeg,image/png,application/pdf" : "image/jpeg,image/png"} disabled={busy} onChange={event => selectFile(side, event.target.files?.[0] ?? null)} />
      <div onDragOver={event => { event.preventDefault(); if (!busy) setDragging(side); }} onDragLeave={() => setDragging(null)} onDrop={event => { event.preventDefault(); setDragging(null); if (!busy) selectFile(side, event.dataTransfer.files[0] ?? null); }} className={cn("flex min-h-56 flex-col items-center justify-center rounded-lg border border-dashed bg-surface/50 px-4 py-6 text-center transition-colors", dragging === side && "border-primary bg-primary/10")}>
        {file ? <><div className="mb-3 flex h-28 w-full items-center justify-center">{preview ? <img src={preview} alt={`${label} preview`} className="h-full max-w-full rounded object-contain" /> : <FileText className="h-12 w-12 text-cyan" />}</div><p className="max-w-full break-all text-xs font-medium">{file.name}</p><p className="mt-1 text-xs text-muted-foreground">{(file.size / (1024 * 1024)).toFixed(2)} MB</p><Button type="button" variant="ghost" size="sm" disabled={busy} onClick={() => { selectFile(side, null); if (input.current) input.current.value = ""; }} className="mt-2"><X className="h-4 w-4" /> Remove</Button></> : <><div className="mb-3 grid h-16 w-24 place-items-center rounded-lg border border-primary/30 bg-primary/5 text-primary"><CreditCard className="h-10 w-10" /></div><p className="text-sm font-medium">Upload {side === "front" ? "front of ID" : "photo of you holding the ID"}</p><p className="mt-1 text-xs text-muted-foreground">{side === "front" ? "JPG, PNG or PDF" : "JPG or PNG"} · Up to 10 MB</p><Button type="button" variant="outline" disabled={busy} onClick={() => input.current?.click()} className="mt-4"><Upload className="h-4 w-4" /> Choose file</Button></>}
      </div>
    </div>;
  }

  return <div className="space-y-8">
    <header className="flex flex-wrap items-start justify-between gap-4 border-b pb-7">
      <div><p className="mb-3 flex items-center gap-2 font-mono text-xs uppercase text-cyan"><ShieldCheck className="h-4 w-4" /> KYC verification</p><h1 className="text-3xl font-semibold sm:text-4xl">Verify your identity</h1><p className="mt-3 max-w-xl text-sm text-muted-foreground">Upload the front of your government-issued ID and a photo of you holding that same ID.</p></div>
      <StatusPill value={status} />
    </header>
    <ol aria-label="Verification progress" className="grid grid-cols-3 border-b pb-6">
      {[{ label: "Identity document", done: locked }, { label: "Team review", done: approved }, { label: "Verified", done: approved }].map((step, index) => <li key={step.label} className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-center"><span className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-full border font-mono text-xs", step.done || index === 0 ? "border-primary/40 bg-primary/10 text-primary" : "text-muted-foreground")}>{step.done ? <Check className="h-4 w-4" /> : `0${index + 1}`}</span><span className="pr-2 text-xs font-medium sm:text-sm">{step.label}</span></li>)}
    </ol>
    <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_280px]">
      <section className="min-w-0">
        {locked ? <div className="flex min-h-80 flex-col items-center justify-center border-y bg-primary/5 px-6 py-10 text-center"><span className="mb-6 grid h-20 w-20 place-items-center rounded-full border border-primary/30 bg-primary/10 text-primary">{approved ? <ShieldCheck className="h-10 w-10" /> : <Clock3 className="h-10 w-10" />}</span><h2 className="text-2xl font-semibold">{approved ? "Identity verified" : "Your documents are in review"}</h2><p className="mt-3 max-w-sm text-sm text-muted-foreground">{approved ? "Your identity check is complete." : "Both verification images were submitted securely. Your verification status will update after review."}</p></div> :
        <form onSubmit={send} className="space-y-6">
          <div><h2 className="text-xl font-semibold">Government-issued ID</h2><p className="mt-2 text-sm text-muted-foreground">Submit the front and selfie of your passport, national identity card or driving licence. For documents that do not have a conventional holding-ID photo, upload the document's second identity/details page.</p></div>
          {status === "rejected" && <p role="alert" className="border-l-2 border-warning bg-warning/10 px-4 py-3 text-sm text-warning">{reviewReason || "Your previous submission was rejected. Please upload both images again."}</p>}
          <div className="grid gap-5 md:grid-cols-2">{uploadCard("front", frontFile, frontPreview, frontInput)}{uploadCard("selfie", selfieFile, selfiePreview, selfieInput)}</div>
          {message && <p role="alert" className="text-sm text-warning">{message}</p>}
          <div className="flex flex-wrap items-center justify-between gap-4 border-t pt-5"><span className="flex items-center gap-2 text-xs text-muted-foreground"><LockKeyhole className="h-4 w-4 text-primary" /> Both images stored privately</span><Button type="submit" className="w-full sm:w-auto" disabled={busy || !frontFile || !selfieFile || Boolean(frontFile && kycFileError(frontFile)) || Boolean(selfieFile && kycSelfieFileError(selfieFile))}><FileCheck2 className="h-4 w-4" />{busy ? "Submitting both images…" : "Submit both images for verification"}</Button></div>
        </form>}
      </section>
      <aside className="space-y-7 border-t pt-6 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0">
        <div><h2 className="flex items-center gap-2 text-sm font-semibold"><ScanFace className="h-5 w-5 text-cyan" /> Before you submit</h2><ul className="mt-5 space-y-4 text-sm text-muted-foreground">{["Upload the front of your valid ID and a photo of you holding that same ID.", "Keep all four corners visible.", "Make sure your photo and details are readable.", "Avoid glare, blur and cropped edges."].map(note => <li key={note} className="flex gap-3"><Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" /><span>{note}</span></li>)}</ul></div>
        <div className="border-t pt-6"><LockKeyhole className="mb-3 h-6 w-6 text-primary" /><h3 className="text-sm font-semibold">Your information stays private</h3><p className="mt-2 text-xs leading-relaxed text-muted-foreground">Documents are visible only to you and authorised identity reviewers. They are never displayed on your profile or leaderboard.</p></div>
      </aside>
    </div>
  </div>;
}

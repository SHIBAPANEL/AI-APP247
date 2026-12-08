import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import { createDepositSchema, depositResultMessage, proofSubmissionSchema, reviewDepositSchema, walletSettingsSchema, proofBytesValid, proofFileError, validTransaction, type DepositWallet, type ManualDeposit } from "./deposits";

export const getDepositWorkspace = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
 const { data: admin, error: roleError } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
 if (roleError) throw new Error("Deposit services are unavailable.");
 const [wallets, deposits, eligible] = await Promise.all([
  context.supabase.from("deposit_wallets").select("network,asset,address,enabled,instructions,version").order("network"),
  admin ? context.supabase.from("deposits").select("*").order("created_at", { ascending: false }) : context.supabase.from("deposits").select("*").eq("user_id", context.userId).order("created_at", { ascending: false }),
  context.supabase.rpc("deposit_member_eligible", { _id: context.userId }),
 ]);
 if (wallets.error || deposits.error || eligible.error) return { available: false, wallets: [] as DepositWallet[], deposits: [] as ManualDeposit[], eligible: false, admin: Boolean(admin) };
 return { available: true, wallets: (wallets.data ?? []) as DepositWallet[], deposits: (deposits.data ?? []).map(d => ({ ...d, amount: Number(d.amount) })) as ManualDeposit[], eligible: eligible.data === true, admin: Boolean(admin) };
});

// A member deposit is created only together with its transaction hash and proof file.
export const submitDepositProof = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).inputValidator((input: unknown) => proofSubmissionSchema.parse(input)).handler(async ({ data, context }) => {
 if (!data.proofRef.startsWith(`${context.userId}/${data.id}/`) || !validTransaction(data.network, data.reference)) return { ok: false, message: "Check your receipt and transaction hash." };
 const { data: file, error: fileError } = await context.supabase.storage.from("deposit-proofs").download(data.proofRef);
 if (fileError || !file || proofFileError(file)) return { ok: false, message: depositResultMessage("invalid_proof") };
 const bytes = new Uint8Array(await file.slice(0, 8).arrayBuffer());
 if (!proofBytesValid(bytes, file.type)) return { ok: false, message: "The receipt content does not match its file type." };
 const { data: result, error } = await context.supabase.rpc("submit_deposit_with_proof", { _id: data.id, _network: data.network, _amount: data.amount, _wallet_version: data.version, _reference: data.reference, _proof_ref: data.proofRef });
 return { ok: !error && ["submitted", "already_submitted"].includes(result ?? ""), message: error ? "Your deposit couldn't be submitted. Please retry." : depositResultMessage(result ?? "") };
});

export const saveDepositWallet = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).inputValidator((input: unknown) => walletSettingsSchema.parse(input)).handler(async ({ data, context }) => {
 const { data: result, error } = await context.supabase.rpc("admin_save_deposit_wallet", { _network: data.network, _address: data.address, _enabled: data.enabled, _instructions: data.instructions, _expected_version: data.version });
 return { ok: !error && result === "saved", message: error ? "Only authorised administrators can change receiving wallets." : depositResultMessage(result ?? "") };
});

export const reviewManualDeposit = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).inputValidator((input: unknown) => reviewDepositSchema.parse(input)).handler(async ({ data, context }) => {
 const { data: result, error } = await context.supabase.rpc("admin_review_deposit", { _id: data.id, _approve: data.approve, _reason: data.reason });
 return { ok: !error && ["confirmed", "rejected"].includes(result ?? ""), message: error ? "This deposit could not be reviewed." : depositResultMessage(result ?? "") };
});

export const getDepositProof = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).strict().parse(input)).handler(async ({ data, context }) => {
 const { data: deposit, error } = await context.supabase.from("deposits").select("user_id,proof_ref").eq("id", data.id).single();
 if (error || !deposit?.proof_ref || !deposit.proof_ref.startsWith(`${deposit.user_id}/${data.id}/`)) return { url: null };
 if (deposit.user_id !== context.userId) {
  const { data: admin, error: roleError } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
  if (roleError || !admin) return { url: null };
 }
 const { data: signed, error: signError } = await context.supabase.storage.from("deposit-proofs").createSignedUrl(deposit.proof_ref, 120);
 return { url: signError ? null : signed?.signedUrl ?? null };
});
import { z } from "zod";
import { depositNetworks, validWalletAddress, validTransaction } from "./deposits";

export const withdrawalSchema = z.object({
  id: z.string().uuid(),
  amount: z.number().finite().min(10, "Minimum withdrawal is 10 USDT.").max(1_000_000_000).refine(n => /^\d+(\.\d{1,8})?$/.test(String(n)), "Use no more than 8 decimal places."),
  network: z.enum(depositNetworks),
  address: z.string().trim().max(120),
}).strict().refine(v => validWalletAddress(v.network, v.address), "Check your withdrawal address for this network.");
export const withdrawalReviewSchema = z.object({ id: z.string().uuid(), action: z.enum(["approve", "reject", "complete"]), reason: z.string().trim().max(1000), reference: z.string().trim().max(100), network: z.enum(depositNetworks) }).strict().refine(v => v.action !== "reject" || v.reason.length >= 3, "Add a rejection reason.").refine(v => v.action !== "complete" || validTransaction(v.network, v.reference), "Enter the payout transaction hash.");
export type WithdrawalRecord = { id: string; user_id: string; amount: number; asset: string; network: string; address: string; status: string; reference: string | null; review_reason: string | null; created_at: string };
export const withdrawalMessage = (code: string) => ({ requested: "Withdrawal submitted for review.", approved: "Withdrawal approved. Send the payout before recording completion.", paid: "Withdrawal completed and transaction recorded.", rejected: "Withdrawal rejected; reserved earnings released.", insufficient_earnings: "This amount exceeds your available earnings.", not_eligible: "Your account must be active and your identity verified.", invalid_address: "Check the wallet address for this network.", invalid_amount: "Enter a positive amount with up to 8 decimal places.", already_submitted: "This withdrawal has already been submitted.", already_reviewed: "This withdrawal has already been reviewed. Refresh the list.", invalid_reference: "Enter the actual payout transaction hash.", duplicate_reference: "This payout transaction has already been recorded.", reason_required: "Add a rejection reason.", not_found: "Withdrawal not found." }[code] ?? "Withdrawal service is unavailable. Complete the withdrawal setup or retry.");

import { describe, expect, it } from "vitest";
import { earningsBalance, walletBalance, withdrawableEarnings, type BalanceInput } from "@/lib/balance";
import { withdrawalSchema, withdrawalReviewSchema } from "@/lib/withdrawals";
const input: BalanceInput = { deposits: [{ amount: 1000, status: "confirmed" }], positions: [{ amount: 300, status: "active" }], commissions: [{ amount: 80, status: "eligible" }, { amount: 20, status: "paid" }, { amount: 900, status: "pending" }], withdrawals: [], adjustments: [{ amount: 200, direction: "credit" }] };
describe("earnings-only withdrawals", () => {
  it("deposits and admin funding cannot be withdrawn as earnings", () => { expect(withdrawableEarnings({ ...input, commissions: [] })).toBe(0); });
  it("wallet balance excludes earnings and locked principal", () => { expect(walletBalance(input)).toBe(900); expect(earningsBalance(input)).toBe(100); });
  it("reserves requested, approved and paid withdrawals only", () => { expect(withdrawableEarnings({ ...input, withdrawals: [{ amount: 10, status: "requested" }, { amount: 20, status: "approved" }, { amount: 30, status: "paid" }, { amount: 99, status: "rejected" }] })).toBe(40); });
  it("cannot withdraw beyond total recorded funds after deductions", () => { expect(withdrawableEarnings({ ...input, adjustments: [{ amount: 750, direction: "debit" }] })).toBe(50); });
  it("rejects invalid destination addresses", () => { expect(withdrawalSchema.safeParse({ id: "11111111-1111-4111-8111-111111111111", amount: 10, network: "ERC20", address: "invalid" }).success).toBe(false); });
  it("completion requires an actual network transaction hash", () => { expect(withdrawalReviewSchema.safeParse({ id: "11111111-1111-4111-8111-111111111111", action: "complete", network: "ERC20", reference: "", reason: "" }).success).toBe(false); });
});
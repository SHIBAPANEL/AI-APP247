import { describe, expect, it } from "vitest";
import { createDepositSchema, depositEligible, depositNetworks, proofBytesValid, proofFileError, proofSubmissionSchema, reviewDepositSchema, validTransaction, validWalletAddress, walletSettingsSchema } from "@/lib/deposits";
import { availableBalance } from "@/lib/balance";
import { readFileSync } from "node:fs";

describe("manual deposit rules", () => {
 it("requires at least 30 USDT when selecting and submitting a member deposit", () => {
  const id = "11111111-1111-1111-1111-111111111111";
  for (const amount of [0, 20, 29.99999999, 30, 30.00000001, 50]) {
   const input = { network: "BEP20", amount, version: 1 };
   expect(createDepositSchema.safeParse(input).success).toBe(amount >= 30);
   expect(proofSubmissionSchema.safeParse({ ...input, id, reference: "0x" + "a".repeat(64), proofRef: `${id}/${id}/${id}.png` }).success).toBe(amount >= 30);
  }
 });
 it("exempts active admins from team and KYC but preserves account status guards", () => { expect(depositEligible("active", false, "not_started", ["admin"])).toBe(true); expect(depositEligible("active", false, "not_started", ["nano"])).toBe(false); expect(depositEligible("suspended", false, "not_started", ["admin"])).toBe(false); expect(depositEligible("banned", false, "not_started", ["admin"])).toBe(false); });
 it("supports exactly the four supplied USDT networks", () => { expect(depositNetworks).toEqual(["BEP20", "ERC20", "TRC20", "SOL"]); });
 it("validates the supplied BEP20 address", () => { expect(validWalletAddress("BEP20", "0x22eAF6FDb5f4057cAe03df0c8f2053Da734428AE")).toBe(true); expect(validWalletAddress("BEP20", "TXKDbYRN7a7QKVwY8xYWwf8vwysBUwUjtr")).toBe(false); });
 it("validates the supplied ERC20 address", () => { expect(validWalletAddress("ERC20", "0x22eAF6FDb5f4057cAe03df0c8f2053Da734428AE")).toBe(true); expect(validWalletAddress("ERC20", "bad")).toBe(false); });
 it("validates the supplied TRC20 address", () => { expect(validWalletAddress("TRC20", "TXKDbYRN7a7QKVwY8xYWwf8vwysBUwUjtr")).toBe(true); expect(validWalletAddress("TRC20", "0x22eAF6FDb5f4057cAe03df0c8f2053Da734428AE")).toBe(false); });
 it("validates the supplied Solana address", () => { expect(validWalletAddress("SOL", "ANoRy1AJwfMVyHGZKhferReyZeu7PRE1KcYq74je2jb7")).toBe(true); expect(validWalletAddress("SOL", "contains0")).toBe(false); });
 it("keeps initial wallet data exactly as supplied", () => { const sql = readFileSync("deployment/migrations/0008_deposit_wallets.sql", "utf8"); expect(sql).toContain("('BEP20','USDT','0x22eAF6FDb5f4057cAe03df0c8f2053Da734428AE'"); expect(sql).toContain("('ERC20','USDT','0x22eAF6FDb5f4057cAe03df0c8f2053Da734428AE'"); expect(sql).toContain("('TRC20','USDT','TXKDbYRN7a7QKVwY8xYWwf8vwysBUwUjtr'"); expect(sql).toContain("('SOL','USDT','ANoRy1AJwfMVyHGZKhferReyZeu7PRE1KcYq74je2jb7'"); });
 it("requires an active accepted team and approved KYC", () => { expect(depositEligible("active", true, "approved")).toBe(true); expect(depositEligible("active", false, "approved")).toBe(false); expect(depositEligible("suspended", true, "approved")).toBe(false); expect(depositEligible("active", true, "submitted")).toBe(false); });
 it("does not accept caller-supplied owner or address on deposit creation", () => { const input = { network: "BEP20", amount: 30, version: 1 }; expect(createDepositSchema.safeParse(input).success).toBe(true); expect(createDepositSchema.safeParse({ ...input, userId: "someone-else" }).success).toBe(false); expect(createDepositSchema.safeParse({ ...input, address: "replacement" }).success).toBe(false); });
 it("rejects zero, nonfinite or excessive precision", () => { for (const amount of [0, -1, Infinity, 1.123456789]) expect(createDepositSchema.safeParse({ network: "BEP20", amount, version: 1 }).success).toBe(false); });
 it("requires a reason for admin approval and rejection", () => { for (const approve of [true, false]) { expect(reviewDepositSchema.safeParse({ id: "8c8ec772-9107-4c9e-bb58-f497b5d309bc", approve, reason: "" }).success).toBe(false); expect(reviewDepositSchema.safeParse({ id: "8c8ec772-9107-4c9e-bb58-f497b5d309bc", approve, reason: "Verified transfer" }).success).toBe(true); } });
 it("rejects foreign-network wallet settings", () => { expect(walletSettingsSchema.safeParse({ network: "TRC20", address: "0x22eAF6FDb5f4057cAe03df0c8f2053Da734428AE", enabled: true, instructions: "", version: 1 }).success).toBe(false); });
 it("allows only JPG PNG PDF receipts up to 10 MB", () => { expect(proofFileError({ type: "application/pdf", size: 10 * 1024 * 1024 })).toBe(""); expect(proofFileError({ type: "application/pdf", size: 10 * 1024 * 1024 + 1 })).not.toBe(""); expect(proofFileError({ type: "text/html", size: 100 })).not.toBe(""); });
 it("verifies receipt signatures instead of trusting extension", () => { expect(proofBytesValid(new Uint8Array([37,80,68,70,45]), "application/pdf")).toBe(true); expect(proofBytesValid(new Uint8Array([60,104,116,109,108]), "application/pdf")).toBe(false); });
 it("requires network-valid transaction hashes", () => { expect(validTransaction("BEP20", `0x${"a".repeat(64)}`)).toBe(true); expect(validTransaction("TRC20", `0x${"a".repeat(64)}`)).toBe(false); expect(validTransaction("SOL", "z".repeat(88))).toBe(true); });
 it("credits approved deposits only, never pending or rejected ones", () => { const base = { withdrawals: [], positions: [], adjustments: [], commissions: [] }; expect(availableBalance({ ...base, deposits: [{ amount: 25, status: "pending" }, { amount: 40, status: "rejected" }] })).toBe(0); expect(availableBalance({ ...base, deposits: [{ amount: 25, status: "confirmed" }, { amount: 40, status: "pending" }] })).toBe(25); });
});
describe("deposit submission requires proof", () => {
  it("rejects a deposit without a transaction hash or proof file", async () => {
    const { proofSubmissionSchema } = await import("@/lib/deposits");
    const id = "11111111-1111-1111-1111-111111111111";
    expect(proofSubmissionSchema.safeParse({ id, network: "BEP20", amount: 50, version: 1 }).success).toBe(false);
    expect(proofSubmissionSchema.safeParse({ id, network: "BEP20", amount: 50, version: 1, reference: "0x" + "a".repeat(64), proofRef: `${id}/${id}/${id}.png` }).success).toBe(true);
  });
});

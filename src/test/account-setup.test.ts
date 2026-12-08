import { describe, it, expect } from "vitest";
import { accountSetup, needsTeamReminder, needsSetupReminder, signupDetails, kycFileError, kycReferenceSchema } from "@/lib/account-setup";

const empty = { roles: ["nano" as const], leader: null, kycStatus: "not_started", deposits: [] };
describe("Referral signup and account setup", () => {
  it("passes the referral link code to account creation even without a session", () => {
    expect(signupDetails({ name: " New User ", username: "NEW_USER", referralCode: " d662fa26 " })).toEqual({ display_name: "New User", username: "new_user", referral_code: "D662FA26" });
  });
  it("shows the reminder when a member has no team", () => {
    expect(needsTeamReminder(empty)).toBe(true);
    expect(needsTeamReminder({ ...empty, leader: { name: "Leader", username: "alpha" } })).toBe(false);
  });
  it("starts with team, verification and funding incomplete", () => {
    expect(accountSetup(empty).map(s => [s.key, s.done])).toEqual([["team", false], ["kyc", false], ["fund", false]]);
  });
  it("reminds linked members when verification is incomplete", () => {
    expect(needsSetupReminder({ ...empty, leader: { name: "Leader", username: "alpha" } })).toBe(true);
  });
  it("exempts admins from all setup steps without a team, KYC or funding", () => {
    const admin = { ...empty, roles: ["admin" as const] };
    expect(accountSetup(admin)).toEqual([]);
    expect(needsSetupReminder(admin)).toBe(false);
    expect(needsTeamReminder(admin)).toBe(false);
    expect(needsSetupReminder({ ...empty, roles: ["nano", "admin"] })).toBe(false);
  });
  it("stops reminding when all three recorded steps are complete", () => {
    expect(needsSetupReminder({ ...empty, leader: { name: "Leader", username: "alpha" }, kycStatus: "approved", deposits: [{ id: "1", asset: "USDT", network: "test", amount: 100, status: "confirmed", detail: "", createdAt: "", reviewedAt: null }] })).toBe(false);
  });
  it("does not mark pending KYC as verified", () => {
    expect(accountSetup({ ...empty, kycStatus: "submitted" })[1]?.done).toBe(false);
    expect(accountSetup({ ...empty, kycStatus: "approved" })[1]?.done).toBe(true);
  });
  it("marks funding complete only after a positive confirmed deposit", () => {
    const deposit = { id: "1", asset: "USDT", network: "test", amount: 100, status: "pending", detail: "", createdAt: "", reviewedAt: null };
    expect(accountSetup({ ...empty, deposits: [deposit] })[2]?.done).toBe(false);
    expect(accountSetup({ ...empty, deposits: [{ ...deposit, status: "confirmed" }] })[2]?.done).toBe(true);
    expect(accountSetup({ ...empty, deposits: [{ ...deposit, status: "confirmed", amount: 0 }] })[2]?.done).toBe(false);
  });
});
describe("Private identity documents", () => {
  it("allows supported files up to 10 MB and rejects larger files", () => {
    expect(kycFileError({ type: "application/pdf", size: 10 * 1024 * 1024 })).toBe("");
    expect(kycFileError({ type: "application/pdf", size: 10 * 1024 * 1024 + 1 })).not.toBe("");
    expect(kycFileError({ type: "text/html", size: 100 })).not.toBe("");
  });
  it("rejects external document links", () => {
    expect(kycReferenceSchema.safeParse({ documentRef: "https://example.com/id.pdf" }).success).toBe(false);
    expect(kycReferenceSchema.safeParse({ documentRef: "00000000-0000-0000-0000-000000000001/00000000-0000-0000-0000-000000000002.pdf" }).success).toBe(true);
  });
});
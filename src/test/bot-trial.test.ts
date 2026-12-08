import { describe, expect, it } from "vitest";
import { botTrialDays, botSubscriptionTerms, trialOfferDays } from "../lib/bot-trial";
import { plans } from "../lib/site-data";

describe("new-signup subscription trial", () => {
  it("offers 30 days for the smallest bot", () => {
    expect(botTrialDays({ slug: "nexus-dual-net" })).toBe(30);
  });
  it.each(["omnichain-multi", "apex-synergy", "delta-whale"])("offers 14 days for %s", slug => {
    expect(botTrialDays({ slug })).toBe(14);
  });
  it("does not offer a second trial on any bot after an account claims one", () => {
    for (const plan of plans) {
      expect(trialOfferDays(plan, { newSignup: true, trialClaimed: true })).toBe(0);
    }
  });
  it("limits the offer to new signups", () => {
    expect(trialOfferDays({ slug: "nexus-dual-net" }, { newSignup: false, trialClaimed: false })).toBe(0);
    expect(trialOfferDays({ slug: "nexus-dual-net" }, { newSignup: true, trialClaimed: false })).toBe(30);
  });
  it("preserves the original principal lock periods during the fee trial", () => {
    expect(plans.map(plan => botSubscriptionTerms(plan).principalLockDays)).toEqual([360, 270, 180, 90]);
  });
  it("requires a deliberate paid subscription choice after the trial", () => {
    for (const plan of plans) {
      expect(botSubscriptionTerms(plan).automaticEnrollment).toBe(false);
      expect(botSubscriptionTerms(plan).automaticCharge).toBe(false);
    }
  });
  it("does not invent trial terms for newly created bots", () => {
    expect(botTrialDays({ slug: "new-bot" })).toBe(0);
  });
});
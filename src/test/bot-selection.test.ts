import { describe, expect, it } from "vitest";
import { plans } from "@/lib/site-data";
import { allocationError, canActivateBot, rewardCycleDays } from "@/lib/bot-selection";

describe("bot selection rules", () => {
  const expected = [[20,14999,360,9],[15000,74999,270,69],[75000,149999,180,199],[150000,2000000,90,499]];
  plans.forEach((plan, index) => {
    it(`${plan.name} retains supplied terms and enforces inclusive allocation limits`, () => {
      expect([plan.min,plan.max,plan.lockDays,plan.monthlyFee]).toEqual(expected[index]);
      expect(allocationError(plan, String(plan.min))).toBeNull();
      expect(allocationError(plan, String(plan.max))).toBeNull();
      expect(allocationError(plan, String(plan.min - .01))).not.toBeNull();
      expect(allocationError(plan, String(plan.max + .01))).not.toBeNull();
    });
  });
  it("simple reward cycle is weekly", () => expect(rewardCycleDays("simple")).toBe(7));
  it("compound reward cycle is thirty days", () => expect(rewardCycleDays("compound")).toBe(30));
  it("rejects invalid and empty allocations", () => {
    for (const amount of ["", "NaN", "Infinity", "20.001"]) expect(allocationError({min:20,max:14999}, amount)).not.toBeNull();
  });
  it("requires an accepted team even when all other checks pass", () => expect(canActivateBot({acceptedTeam:false,approvedPlan:true,verifiedFunding:true,operationsEnabled:true})).toBe(false));
  it("never unlocks activation while operations are off", () => expect(canActivateBot({acceptedTeam:true,approvedPlan:true,verifiedFunding:true,operationsEnabled:false})).toBe(false));
  it("requires verified funding and an approved plan", () => {
    expect(canActivateBot({acceptedTeam:true,approvedPlan:false,verifiedFunding:true,operationsEnabled:true})).toBe(false);
    expect(canActivateBot({acceptedTeam:true,approvedPlan:true,verifiedFunding:false,operationsEnabled:true})).toBe(false);
  });
});
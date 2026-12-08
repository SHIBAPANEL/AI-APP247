import { describe, it, expect } from "vitest";
import { rewardAmount, stakingSchema, reserveSchema } from "@/lib/staking";
import { rewardCycleDays } from "@/lib/bot-selection";
import { walletBalance } from "@/lib/balance";
describe("funded staking rules", () => {
 it("Omnichain earns 2% per covered day", () => { expect(rewardAmount(15000, .02, 7)).toBe(2100); });
 it("Simple credits weekly", () => { expect(rewardCycleDays("simple")).toBe(7); });
 it("Compound credits every 30 days without reinvesting", () => { expect(rewardCycleDays("compound")).toBe(30); expect(rewardAmount(15000,.02,30)).toBe(9000); });
 it("days without subscription coverage earn nothing", () => { expect(rewardAmount(15000,.02,0)).toBe(0); });
 it("reserve funding requires explicit verification", () => { expect(reserveSchema.safeParse({amount:1000,reference:"company-001",confirmed:false}).success).toBe(false); });
 it("rejects sub-cent allocations", () => { expect(stakingSchema.safeParse({ id:"11111111-1111-4111-8111-111111111111",slug:"nexus-dual-net",amount:20.001,mode:"simple",trial:true }).success).toBe(false); });
 it("completed principal stays outside the wallet until released",()=>{const input={deposits:[{amount:100,status:"confirmed"}],positions:[{amount:100,status:"completed",principalReleasedAt:null}],commissions:[],withdrawals:[],adjustments:[]};expect(walletBalance(input)).toBe(0);expect(walletBalance({...input,positions:[{amount:100,status:"completed",principalReleasedAt:"2026-11-07T00:00:00Z"}]})).toBe(100);});
});import { subscriptionState } from "@/lib/staking";
describe("bot subscription state", () => {
 const now = Date.parse("2026-12-01T00:00:00Z"), mat = "2027-11-02T00:00:00Z";
 it("ended subscriptions pause rewards", () => { expect(subscriptionState("2026-11-30T00:00:00Z", mat, now)).toBe("ended"); });
 it("reminds within 3 days of the end", () => { expect(subscriptionState("2026-12-03T00:00:00Z", mat, now)).toBe("ending_soon"); expect(subscriptionState("2026-12-05T00:00:00Z", mat, now)).toBe("active"); });
 it("cannot extend past maturity", () => { expect(subscriptionState(mat, mat, now)).toBe("covered_to_maturity"); });
});

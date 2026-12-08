import { describe, it, expect } from "vitest";
import { accessService, financialOperationsEnabled, stakingOpen } from "@/lib/platform";
import { plans } from "@/lib/site-data";

describe("Account access", () => {
  it("still refuses to save invitation requests", async () => {
    expect((await accessService.requestInvitation({ name: "Sample", email: "sample@example.com" })).status).toBe("unavailable");
  });
});

describe("Financial safety", () => {
  it("keeps funding operations inactive", () => {
    expect(financialOperationsEnabled).toBe(false);
  });

  it("keeps staking closed while every plan is still draft", () => {
    expect(plans.every((p) => p.status === "Draft")).toBe(true);
    expect(stakingOpen(plans)).toBe(false);
  });

  it("opens staking only once a plan's terms are approved", () => {
    expect(stakingOpen([{ status: "Draft" }, { status: "Active" }])).toBe(true);
  });

  it("never opens staking on a suspended or archived plan", () => {
    expect(stakingOpen([{ status: "Suspended" }, { status: "Archived" }, { status: "Under Review" }])).toBe(false);
  });
});

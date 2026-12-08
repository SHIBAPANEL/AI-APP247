import { describe, expect, it } from "vitest";
import { plans } from "@/lib/site-data";
import { planDailyRate, planCompoundModifier, projectRewards } from "@/lib/roi";

describe("ROI projections use proposed draft rates", () => {
  it("keeps the owner-approved staker rates per bot", () => {
    expect(planDailyRate(plans[0]!)).toBe(0.01); // Nexus 1%
    expect(planDailyRate({ slug: "omnichain-multi" })).toBe(0.02); // Omnichain 2% daily ROI
    expect(planDailyRate(plans[2]!)).toBe(0.04); // Apex 4%
    expect(planDailyRate(plans[3]!)).toBe(0.07); // Delta 7%
  });

  it("compound credits use the base ROI without an unapproved modifier", () => {
    expect(planCompoundModifier(plans[0]!)).toBe(0.005);
    const compound = projectRewards(plans[0]!, 1000, "compound");
    expect(compound.effectiveDailyRate).toBeCloseTo(0.01);
  });

  it("simple mode pays flat daily rewards over the full principal term", () => {
    const p = projectRewards(plans[0]!, 1000, "simple");
    expect(p.horizonDays).toBe(360);
    expect(p.projectedRewards).toBeCloseTo(1000 * 0.01 * 360);
    expect(p.projectedTotal).toBeCloseTo(1000 + 1000 * 0.01 * 360);
  });

  it("compound credits earnings without automatic reinvestment", () => {
    const p = projectRewards(plans[1]!, 15000, "compound");
    expect(p.projectedRewards).toBeCloseTo(15000 * 0.02 * 270);
  });

  it("reward cycles follow weekly simple and 30-day compound withdrawals", () => {
    expect(projectRewards(plans[0]!, 1000, "simple").cycleDays).toBe(7);
    expect(projectRewards(plans[0]!, 1000, "simple").cycles).toBe(Math.floor(360 / 7));
    expect(projectRewards(plans[0]!, 1000, "compound").cycleDays).toBe(30);
    expect(projectRewards(plans[0]!, 1000, "compound").cycles).toBe(12);
  });
});

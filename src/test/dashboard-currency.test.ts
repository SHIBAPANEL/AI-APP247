import { describe, expect, it } from "vitest";
import { dashboardAmount } from "@/lib/dashboard-currency";

describe("dashboard USD presentation", () => {
  it("preserves the recorded amount without a currency conversion", () => {
    expect(dashboardAmount(30)).toBe("30.00");
    expect(dashboardAmount(1234.56)).toBe("1,234.56");
    expect(dashboardAmount(0)).toBe("0.00");
  });
});
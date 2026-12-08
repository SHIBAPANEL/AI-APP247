import { describe, expect, it } from "vitest";
import { dailyEarningsProgress } from "@/lib/staking";

const base = { principal: 20, rate: .01, startedAt: "2026-11-07T00:00:00Z", maturesAt: "2027-11-02T00:00:00Z", lastCreditedAt: null, periods: [{ startsAt: "2026-11-07T00:00:00Z", endsAt: "2026-12-07T00:00:00Z" }] };
describe("display-only daily earnings", () => {
 it("shows 0.20 USDT after one eligible day on a 20 USDT Nexus stake", () => { expect(dailyEarningsProgress(base, Date.parse("2026-11-08T00:00:00Z")).amount).toBe(.2); });
 it("shows 1.40 USDT at the seven-day credit boundary", () => { expect(dailyEarningsProgress(base, Date.parse("2026-11-14T00:00:00Z")).amount).toBe(1.4); });
 it("excludes days already credited", () => { expect(dailyEarningsProgress({ ...base, lastCreditedAt: "2026-11-14T00:00:00Z" }, Date.parse("2026-11-15T00:00:00Z")).amount).toBe(.2); });
 it("keeps uncredited earnings specific to each stake", () => {
  const now = Date.parse("2026-11-11T00:00:00Z");
  expect(dailyEarningsProgress(base, now).amount).toBe(.8);
  expect(dailyEarningsProgress({ ...base, principal: 50 }, now).amount).toBe(2);
 });
 it("pauses after expiry and excludes a renewal gap", () => {
  const input = { ...base, periods: [{ startsAt: base.startedAt, endsAt: "2026-11-08T00:00:00Z" }, { startsAt: "2026-11-10T00:00:00Z", endsAt: "2026-11-20T00:00:00Z" }] };
  expect(dailyEarningsProgress(input, Date.parse("2026-11-09T00:00:00Z")).amount).toBe(.2);
  expect(dailyEarningsProgress(input, Date.parse("2026-11-11T00:00:00Z")).amount).toBe(.4);
 });
 it("never counts overlapping subscription coverage twice", () => { expect(dailyEarningsProgress({ ...base, periods: [...base.periods, ...base.periods] }, Date.parse("2026-11-08T00:00:00Z")).amount).toBe(.2); });
 it("stops at principal maturity", () => { expect(dailyEarningsProgress({ ...base, maturesAt: "2026-11-08T00:00:00Z" }, Date.parse("2026-11-10T00:00:00Z")).amount).toBe(.2); });
});
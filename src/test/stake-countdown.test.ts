import { describe, expect, it } from "vitest";
import { stakeCountdown } from "@/lib/stake-countdown";

describe("bot earning subscription countdown", () => {
  it("counts days, hours, minutes and seconds to the stored subscription end date", () => {
    expect(stakeCountdown("2026-11-12T04:32:03Z", Date.parse("2026-11-11T03:30:00Z"))).toEqual({ ended: false, days: 1, hours: 1, minutes: 2, seconds: 3 });
  });
  it("decreases every second", () => {
    const end = "2026-11-11T03:31:00Z";
    const now = Date.parse("2026-11-11T03:30:00Z");
    expect(stakeCountdown(end, now)?.minutes).toBe(1);
    expect(stakeCountdown(end, now + 1000)?.seconds).toBe(59);
  });
  it("stops at zero after subscription expiry instead of going negative", () => {
    expect(stakeCountdown("2026-11-11T03:30:00Z", Date.parse("2026-11-12T03:30:00Z"))).toEqual({ ended: true, days: 0, hours: 0, minutes: 0, seconds: 0 });
  });
  it("does not invent a subscription date for missing or invalid records", () => {
    expect(stakeCountdown(null, Date.now())).toBeNull();
    expect(stakeCountdown("invalid", Date.now())).toBeNull();
  });
  it("shows the Nexus 30-day earning period, not the 360-day principal lock", () => {
    expect(stakeCountdown("2026-12-11T03:30:00Z", Date.parse("2026-11-11T03:30:00Z"))?.days).toBe(30);
  });
  it("shows the other bots' 14-day trial earning period", () => {
    expect(stakeCountdown("2026-11-25T03:30:00Z", Date.parse("2026-11-11T03:30:00Z"))?.days).toBe(14);
  });
});
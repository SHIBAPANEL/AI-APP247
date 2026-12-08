import { describe, expect, it } from "vitest";
import {
  aggregateSeries,
  availableBalance,
  buildDailySeries,
  earnedValue,
  foldIntoSeries,
  stakedValue,
  walletBalance,
  earningsBalance,
  withdrawableEarnings,
  referralRewardsEarned,
  canStartStaking,
} from "@/lib/balance";

describe("recorded balance maths", () => {
  it("requires at least 20 USDT of wallet balance to start choosing a stake", () => {
    for (const balance of [0, 19.99999999, 20, 30]) expect(canStartStaking(balance)).toBe(balance >= 20);
    expect(canStartStaking(NaN)).toBe(false);
  });
  it("referral totals include credited USDT direct-deposit rewards from every deposit", () => {
    expect(referralRewardsEarned([
      { amount: 20, asset: "USDT", category: "direct_first_deposit", status: "eligible" },
      { amount: 5, asset: "USDT", category: "direct_deposit", status: "eligible" },
      { amount: 10, asset: "USDT", category: "direct_first_deposit", status: "paid" },
      { amount: 100, asset: "USDT", category: "direct_first_deposit", status: "pending" },
      { amount: 50, asset: "USDT", category: "direct_first_deposit", status: "reversed" },
      { amount: 70, asset: "USDT", category: "staking", status: "eligible" },
      { amount: 90, asset: "BTC", category: "direct_first_deposit", status: "eligible" },
    ])).toBe(35);
  });
  it("a $9 Nexus subscription debit reduces wallet funding, not earnings", () => {
    const input = {
      deposits: [{ amount: 50, status: "confirmed" }],
      positions: [{ amount: 20, status: "active" }],
      commissions: [{ amount: 6, status: "eligible" }],
      withdrawals: [],
      adjustments: [{ amount: 9, direction: "debit" }],
    };
    expect(walletBalance(input)).toBe(21);
    expect(earningsBalance(input)).toBe(6);
    expect(withdrawableEarnings(input)).toBe(6);
  });
  it("counts only active or locked positions as staked", () => {
    expect(
      stakedValue([
        { amount: 100, status: "active" },
        { amount: 50, status: "locked" },
        { amount: 999, status: "completed" },
      ]),
    ).toBe(150);
  });

  it("earned value is paid/eligible commissions plus net adjustments", () => {
    expect(
      earnedValue(
        [
          { amount: 10, status: "paid" },
          { amount: 5, status: "eligible" },
          { amount: 100, status: "pending" },
        ],
        [
          { amount: 20, direction: "credit" },
          { amount: 4, direction: "debit" },
        ],
      ),
    ).toBe(31);
  });

  it("available balance = confirmed deposits − staked − withdrawals out + earnings, never below zero", () => {
    expect(
      availableBalance({
        deposits: [
          { amount: 1000, status: "confirmed" },
          { amount: 500, status: "pending" },
        ],
        withdrawals: [{ amount: 200, status: "paid" }],
        commissions: [{ amount: 50, status: "paid" }],
        positions: [{ amount: 300, status: "active" }],
        adjustments: [{ amount: 25, direction: "credit" }],
      }),
    ).toBe(575);
  });

  it("available balance never goes negative", () => {
    expect(
      availableBalance({
        deposits: [],
        withdrawals: [{ amount: 100, status: "paid" }],
        commissions: [],
        positions: [],
        adjustments: [{ amount: 50, direction: "debit" }],
      }),
    ).toBe(0);
  });
});

describe("activity trend series", () => {
  it("builds a zero-filled daily series of the requested length", () => {
    const series = buildDailySeries(30);
    expect(series).toHaveLength(30);
    expect(series.every((p) => p.signups === 0 && p.depositValue === 0)).toBe(true);
  });

  it("folds rows into their created day and ignores rows outside the window", () => {
    const series = buildDailySeries(10);
    const today = new Date().toISOString();
    foldIntoSeries(series, [{ createdAt: today, amount: 40 }], "deposits", "depositValue");
    const todayPoint = series[series.length - 1]!;
    expect(todayPoint.deposits).toBe(1);
    expect(todayPoint.depositValue).toBe(40);
    foldIntoSeries(series, [{ createdAt: "2020-01-01T00:00:00Z" }], "signups");
    expect(series.reduce((s, p) => s + p.signups, 0)).toBe(0);
  });

  it("aggregates daily points into larger buckets for wider ranges", () => {
    const series = buildDailySeries(400);
    expect(aggregateSeries(series, "daily")).toHaveLength(30);
    expect(aggregateSeries(series, "monthly")).toHaveLength(13); // 90 days / 7
    expect(aggregateSeries(series, "6m")).toHaveLength(6); // 180 days / 30
    expect(aggregateSeries(series, "yearly")).toHaveLength(13); // 365 days / 30
  });
});

// Recorded-balance maths for the console and admin workspace.
// These are ledger figures only — no real money movement is implied.

export type BalanceInput = {
  deposits: { amount: number; status: string }[];
  withdrawals: { amount: number; status: string }[];
  commissions: { amount: number; status: string }[];
  positions: { amount: number; status: string; principalReleasedAt?: string | null }[];
  adjustments: { amount: number; direction: string }[];
};

const ACTIVE_POSITION = ["active", "locked"];
const CONFIRMED_DEPOSIT = ["confirmed", "completed", "approved"];
const OUT_WITHDRAWAL = ["requested", "approved", "paid", "completed"];
const EARNED_COMMISSION = ["paid", "eligible"];

/** Dashboard bot selection requires enough wallet funding for the smallest stake. */
export const canStartStaking = (balance: number) => Number.isFinite(balance) && balance >= 20;

/** Earnings exclude deposits, manual funding, and principal. */
export const earningsBalance = (input: BalanceInput) => input.commissions
  .filter(x => EARNED_COMMISSION.includes(x.status)).reduce((s, x) => s + x.amount, 0);

/** Referral credits are part of shared earnings, not an additional spending wallet. */
export const referralRewardsEarned = (commissions: { amount: number; asset: string; status: string; category?: string }[]) => commissions
  .filter(x => x.asset === "USDT" && (x.category === "direct_first_deposit" || x.category === "direct_deposit") && EARNED_COMMISSION.includes(x.status))
  .reduce((sum, x) => sum + x.amount, 0);

/** Unallocated funding, separate from earnings. */
export const walletBalance = (input: BalanceInput) => Math.max(0,
  input.deposits.filter(x => CONFIRMED_DEPOSIT.includes(x.status)).reduce((s, x) => s + x.amount, 0)
  - allocatedPrincipal(input.positions)
  + input.adjustments.reduce((s, x) => s + (x.direction === "credit" ? x.amount : -x.amount), 0));

/** Pending/approved/completed withdrawals reserve earnings, rejected ones do not. */
export const withdrawableEarnings = (input: BalanceInput) => Math.max(0, Math.min(
  earningsBalance(input) - input.withdrawals.filter(x => OUT_WITHDRAWAL.includes(x.status)).reduce((s, x) => s + x.amount, 0),
  availableBalance(input),
));

/** Funds currently locked in active staking positions. */
export const stakedValue = (p: BalanceInput["positions"]) =>
  p.filter((x) => ACTIVE_POSITION.includes(x.status)).reduce((s, x) => s + x.amount, 0);
export const allocatedPrincipal = (p: BalanceInput["positions"]) => p.filter(x => ACTIVE_POSITION.includes(x.status) || (x.status === "completed" && x.principalReleasedAt === null)).reduce((s,x)=>s+x.amount,0);

/** Everything the member has earned (paid or eligible commissions plus net credits). */
export const earnedValue = (
  c: BalanceInput["commissions"],
  a: BalanceInput["adjustments"],
) =>
  c.filter((x) => EARNED_COMMISSION.includes(x.status)).reduce((s, x) => s + x.amount, 0) +
  a.reduce((s, x) => s + (x.direction === "credit" ? x.amount : -x.amount), 0);

/**
 * Recorded available balance: confirmed funding in, minus funds locked in
 * active positions, minus withdrawals already taken out, plus net manual
 * adjustments and earned commissions. Never below zero.
 */
export const availableBalance = (input: BalanceInput) => {
  const inDeposits = input.deposits
    .filter((d) => CONFIRMED_DEPOSIT.includes(d.status))
    .reduce((s, d) => s + d.amount, 0);
  const outWithdrawals = input.withdrawals
    .filter((w) => OUT_WITHDRAWAL.includes(w.status))
    .reduce((s, w) => s + w.amount, 0);
  const balance =
    inDeposits -
    allocatedPrincipal(input.positions) -
    outWithdrawals +
    earnedValue(input.commissions, input.adjustments);
  return Math.max(0, balance);
};

export type TrendPoint = {
  date: string; // YYYY-MM-DD
  signups: number;
  deposits: number;
  withdrawals: number;
  commissions: number;
  positions: number;
  depositValue: number;
  commissionValue: number;
};

export type TrendRange = "daily" | "monthly" | "3m" | "6m" | "yearly";

const dayKey = (iso: string) => iso.slice(0, 10);

/** Build a zero-filled daily activity series for the last `days` days. */
export function buildDailySeries(days: number): TrendPoint[] {
  const out: TrendPoint[] = [];
  const today = new Date();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    out.push({
      date: d.toISOString().slice(0, 10),
      signups: 0,
      deposits: 0,
      withdrawals: 0,
      commissions: 0,
      positions: 0,
      depositValue: 0,
      commissionValue: 0,
    });
  }
  return out;
}

/** Fold dated rows into a daily series using each row's created_at day. */
export function foldIntoSeries(
  series: TrendPoint[],
  rows: { createdAt: string; amount?: number }[],
  countKey: "signups" | "deposits" | "withdrawals" | "commissions" | "positions",
  valueKey?: "depositValue" | "commissionValue",
) {
  const index = new Map(series.map((p, i) => [p.date, i]));
  for (const row of rows) {
    const i = index.get(dayKey(row.createdAt));
    if (i == null) continue;
    const point = series[i]!;
    point[countKey] += 1;
    if (valueKey) point[valueKey] += row.amount ?? 0;
  }
  return series;
}

/** Aggregate a daily series into the buckets a range switcher shows. */
export function aggregateSeries(series: TrendPoint[], range: TrendRange): TrendPoint[] {
  const days = range === "daily" ? 30 : range === "monthly" ? 90 : range === "3m" ? 90 : range === "6m" ? 180 : 365;
  const sliced = series.slice(-days);
  if (range === "daily") return sliced;
  const bucketSize = range === "monthly" ? 7 : range === "3m" ? 7 : range === "6m" ? 30 : 30;
  const buckets: TrendPoint[] = [];
  for (let i = 0; i < sliced.length; i += bucketSize) {
    const chunk = sliced.slice(i, i + bucketSize);
    buckets.push(
      chunk.reduce<TrendPoint>(
        (acc, p) => ({
          date: acc.date,
          signups: acc.signups + p.signups,
          deposits: acc.deposits + p.deposits,
          withdrawals: acc.withdrawals + p.withdrawals,
          commissions: acc.commissions + p.commissions,
          positions: acc.positions + p.positions,
          depositValue: acc.depositValue + p.depositValue,
          commissionValue: acc.commissionValue + p.commissionValue,
        }),
        { ...chunk[0]! },
      ),
    );
  }
  return buckets;
}

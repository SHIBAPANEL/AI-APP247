import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { consoleOptions } from "@/lib/console";
import { ManualDeposits } from "@/components/console/ManualDeposits";
import { EarningsWithdrawal } from "@/components/console/EarningsWithdrawal";
import { walletBalance } from "@/lib/balance";
import { ConsoleSection, Empty, Figure, Note, StatusPill, money, shortDate } from "@/components/console/parts";

export const Route = createFileRoute("/_authenticated/console/funding")({
  head: () => ({
    meta: [
      { title: "Deposits & withdrawals | BITKERN AI" },
      { name: "description", content: "Review your Bitkern AI deposit and withdrawal records and their status." },
      { property: "og:title", content: "Deposits & withdrawals | BITKERN AI" },
      { property: "og:description", content: "Review your Bitkern AI deposit and withdrawal records and their status." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Funding,
});

function Ledger({ rows, empty, showType = false }: { rows: { id: string; asset: string; amount: number; status: string; detail: string; createdAt: string; network: string; reviewReason?: string; type?: string; direction?: string }[]; empty: string; showType?: boolean }) {
  if (rows.length === 0) return <Empty>{empty}</Empty>;
  return (
    <div className="overflow-x-auto rounded-lg border">
      <table className="w-full text-sm">
        <thead className="bg-surface text-left text-xs uppercase tracking-wide text-muted-foreground">
          <tr>
            {showType && <th className="px-4 py-3">Type</th>}
            <th className="px-4 py-3">Amount</th>
            <th className="px-4 py-3">Network</th>
            <th className="px-4 py-3">Reference</th>
            <th className="px-4 py-3">Status</th>
            <th className="px-4 py-3">Recorded</th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {rows.map((r) => (
            <tr key={r.id}>
              {showType && <td className="px-4 py-3">{r.type}</td>}
              <td className="px-4 py-3 whitespace-nowrap font-medium">{r.direction === "debit" ? "−" : r.direction === "credit" ? "+" : ""}{money(r.amount, r.asset)}</td>
              <td className="px-4 py-3 text-muted-foreground">{r.network}</td>
              <td className="px-4 py-3 font-mono text-xs text-muted-foreground">{r.detail || "—"}</td>
              <td className="px-4 py-3"><StatusPill value={r.status} />{r.reviewReason && <p className="mt-2 max-w-xs break-words text-xs text-muted-foreground">{r.reviewReason}</p>}</td>
              <td className="px-4 py-3 text-muted-foreground">{shortDate(r.createdAt)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Funding() {
  const { data } = useSuspenseQuery(consoleOptions);
  const fundingRows = [
    ...data.deposits.map((deposit) => ({ ...deposit, id: `deposit-${deposit.id}`, type: "Deposit", direction: "credit" })),
    ...data.withdrawals.map((withdrawal) => ({ ...withdrawal, id: `withdrawal-${withdrawal.id}`, type: "Withdrawal", direction: "debit" })),
    ...data.adjustments.map((adjustment) => ({
      id: `adjustment-${adjustment.id}`,
      type: adjustment.direction === "debit"
        ? /^Bot (subscription|continuation): /.test(adjustment.reason) ? "Bot subscription" : "Deduction"
        : "Credit",
      direction: adjustment.direction,
      amount: adjustment.amount,
      asset: adjustment.asset,
      detail: adjustment.reason,
      createdAt: adjustment.createdAt,
      network: "—",
      status: "completed",
    })),
  ].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  return (
    <div className="space-y-10">
      {!data.leader && !data.isAdmin && (
        <Note>
          Join a team before depositing. Apply to a leader or accept an invitation from the{" "}
          <Link to="/console/referrals" className="text-primary underline">Referrals</Link> page.
        </Note>
      )}
      <div className="grid gap-4 sm:grid-cols-3">
        <Figure label="Wallet balance" value={money(walletBalance(data), "USD")} />
      </div>

      <ManualDeposits userId={data.profile.id} />
      <EarningsWithdrawal />

      <ConsoleSection
        title="Wallet Transaction History"
      >
        {data.deposits.some(d => d.status === "rejected") && <Note>Rejected deposits are not credited. Read the review reason before starting a new deposit; do not submit the same transfer twice.</Note>}
        <Ledger rows={fundingRows} showType empty="No wallet transactions yet." />
      </ConsoleSection>


    </div>
  );
}

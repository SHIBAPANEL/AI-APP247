import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { adminOptions } from "@/lib/console";
import { DepositReview } from "@/components/console/DepositReview";
import { WithdrawalReview } from "@/components/console/WithdrawalReview";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import {
  ConsoleSection,
  Empty,
  Figure,
  Note,
  StatusPill,
  money,
  shortDate,
} from "@/components/console/parts";

export const Route = createFileRoute("/_authenticated/admin/finance")({
  head: () => ({
    meta: [
      { title: "Finance | BITKERN AI Operations" },
      { name: "description", content: "Funding queues, commissions and manual adjustments." },
      { property: "og:title", content: "Finance | BITKERN AI Operations" },
      { property: "og:description", content: "Funding queues, commissions and manual adjustments." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Finance,
});

function Finance() {
  const { data } = useSuspenseQuery(adminOptions);
  const r = data.reports;
  const memberName = (id: string) => data.members.find((m) => m.id === id)?.name ?? "Member";

  return (
    <div className="space-y-10">
      <ConsoleSection title="Finance" intro="Funding records, earnings and manual adjustments across all members.">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Figure label="Staked value" value={money(r.stakedValue)} hint={`${r.activePositions} active positions`} />
          <Figure label="Total earned" value={money(r.totalEarned)} hint="Commissions and credits" />
          <Figure label="Commissions paid" value={money(r.commissionsPaid)} />
          <Figure label="Commissions pending" value={money(r.commissionsPending)} hint="Awaiting eligibility" />
        </div>
      </ConsoleSection>

      <DepositReview memberName={memberName} />
      <WithdrawalReview memberName={memberName} />
      <div className="flex flex-wrap gap-3"><Button asChild variant="outline"><Link to="/admin/deposit-settings">Deposit account settings</Link></Button><Button asChild variant="outline"><Link to="/admin/members">Manual credit / debit</Link></Button><Button asChild variant="outline"><Link to="/admin/rewards">Rewards ledger</Link></Button></div>

      <ConsoleSection title="Other finance records" intro="Withdrawal and commission records.">
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="panel-ai p-5">
            <h3 className="mb-3 font-semibold">All funding records</h3>
            {data.deposits.length === 0 ? (
              <Empty>No deposit records.</Empty>
            ) : (
              <ul className="space-y-2 text-sm">
                {data.deposits.map((d) => (
                  <li key={d.id} className="flex items-center justify-between gap-3">
                    <span>
                      {memberName(d.memberId)} · {money(d.amount, d.asset)}
                    </span>
                    <StatusPill value={d.status} />
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="panel-ai p-5">
            <h3 className="mb-3 font-semibold">Withdrawals</h3>
            {data.withdrawals.length === 0 ? (
              <Empty>No withdrawal records.</Empty>
            ) : (
              <ul className="space-y-2 text-sm">
                {data.withdrawals.map((w) => (
                  <li key={w.id} className="flex items-center justify-between gap-3">
                    <span>
                      {memberName(w.memberId)} · {money(w.amount, w.asset)}
                    </span>
                    <StatusPill value={w.status} />
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="panel-ai p-5">
            <h3 className="mb-3 font-semibold">Commissions</h3>
            {data.commissions.length === 0 ? (
              <Empty>No commission records.</Empty>
            ) : (
              <ul className="space-y-2 text-sm">
                {data.commissions.map((c) => (
                  <li key={c.id} className="flex items-center justify-between gap-3">
                    <span>
                      {memberName(c.memberId)} · L{c.level} · {money(c.amount, c.asset)}
                    </span>
                    <StatusPill value={c.status} />
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-3">
              <Note>Direct Alpha bonuses follow first confirmed deposits; payouts remain separate.</Note>
            </div>
          </div>
        </div>
      </ConsoleSection>

      <ConsoleSection
        title="Deductions"
        intro="Deductions and earlier manual entries, with their reference. Admin funding appears under deposits."
      >
        {data.adjustments.length === 0 ? (
          <Empty>No manual adjustments recorded yet.</Empty>
        ) : (
          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full text-sm">
              <thead className="bg-surface text-left text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Member</th>
                  <th className="px-4 py-3">Direction</th>
                  <th className="px-4 py-3">Amount</th>
                  <th className="px-4 py-3">Reference</th>
                  <th className="px-4 py-3">When</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {data.adjustments.map((a) => (
                  <tr key={a.id}>
                    <td className="px-4 py-3 font-medium">{memberName(a.memberId)}</td>
                    <td className="px-4 py-3">
                      <StatusPill value={a.direction === "credit" ? "approved" : "rejected"} />
                      <span className="ml-2 capitalize">{a.direction}</span>
                    </td>
                    <td className="px-4 py-3">{money(a.amount, a.asset)}</td>
                    <td className="px-4 py-3 text-muted-foreground">{a.reason}</td>
                    <td className="px-4 py-3 text-muted-foreground">{shortDate(a.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </ConsoleSection>
    </div>
  );
}

import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { adminOptions } from "@/lib/console";
import { aggregateSeries, type TrendRange } from "@/lib/balance";
import { ConsoleSection, Figure, money } from "@/components/console/parts";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { ArrowUpRight, FileCheck2, Wallet, Layers, Award, RefreshCw } from "lucide-react";

export const Route = createFileRoute("/_authenticated/admin/")({
  head: () => ({
    meta: [
      { title: "Operations overview | BITKERN AI" },
      { name: "description", content: "Platform activity, revenue and earnings monitoring." },
      { property: "og:title", content: "Operations overview | BITKERN AI" },
      { property: "og:description", content: "Platform activity, revenue and earnings monitoring." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Overview,
});

const ranges: { value: TrendRange; label: string }[] = [
  { value: "daily", label: "Daily" },
  { value: "monthly", label: "Monthly" },
  { value: "3m", label: "3 months" },
  { value: "6m", label: "6 months" },
  { value: "yearly", label: "Yearly" },
];

function Overview() {
  const { data, refetch, isFetching } = useSuspenseQuery(adminOptions);
  const [range, setRange] = useState<TrendRange>("monthly");
  const series = aggregateSeries(data.trends, range);
  const r = data.reports;

  return (
    <div className="space-y-10">
      <ConsoleSection
        title="Operations overview"
        action={<Button variant="outline" disabled={isFetching} onClick={() => void refetch()}><RefreshCw className="h-4 w-4" />Refresh records</Button>}
      >
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Figure label="Members" value={String(r.members)} hint={`${r.suspended} suspended or banned`} />
          <Figure label="Active positions" value={String(r.activePositions)} hint={money(r.stakedValue)} />
          <Figure label="Total earned" value={money(r.totalEarned)} hint="Commissions and credits" />
          <Figure label="Available balances" value={money(r.availableBalances)} hint="Recorded member balances" />
          <Figure
            label="Awaiting review"
            value={String(r.pendingDeposits + r.pendingWithdrawals)}
            hint="Deposit and withdrawal records"
          />
          <Figure label="Identity checks" value={String(r.pendingKyc)} hint="Submitted and awaiting review" />
          <Figure label="Commissions paid" value={money(r.commissionsPaid)} />
          <Figure label="Commissions pending" value={money(r.commissionsPending)} hint="Awaiting eligibility" />
        </div>
      </ConsoleSection>

      <section className="space-y-4 border-y py-6"><h2 className="text-lg font-semibold">Review queues & operations</h2><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{[
        { to: "/admin/verification" as const, label: "Identity verification", value: `${r.pendingKyc} awaiting review`, icon: FileCheck2 },
        { to: "/admin/deposits" as const, label: "Deposit requests", value: `${data.deposits.filter(d => d.status === "pending").length} awaiting review`, icon: Wallet },
        { to: "/admin/stakes" as const, label: "Stakes & cycles", value: `${r.activePositions} running positions`, icon: Layers },
        { to: "/admin/recognition" as const, label: "Recognition", value: `${data.badges.length} awarded badges`, icon: Award },
      ].map(item => <Button asChild variant="outline" key={item.to} className="h-auto min-h-28 justify-start p-4"><Link to={item.to}><div className="w-full min-w-0"><div className="flex justify-between"><item.icon className="h-5 w-5 text-primary" /><ArrowUpRight className="h-4 w-4 text-muted-foreground" /></div><p className="mt-4 whitespace-normal text-sm font-semibold">{item.label}</p><p className="mt-1 whitespace-normal text-xs text-muted-foreground">{item.value}</p></div></Link></Button>)}</div></section>

      <ConsoleSection
        title="Activity trends"
        intro="Signups, funding and earnings over time. Empty periods show as zero."
        action={
          <div className="flex flex-wrap gap-1 rounded-lg border p-1">
            {ranges.map((x) => (
              <Button
                key={x.value}
                type="button"
                onClick={() => setRange(x.value)}
                className={cn(
                  "rounded-md px-3 py-1.5 text-xs font-medium text-muted-foreground transition-colors",
                  range === x.value && "bg-primary/15 text-primary",
                )}
              >
                {x.label}
              </Button>
            ))}
          </div>
        }
      >
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="panel-ai p-5">
            <h3 className="mb-4 text-sm font-semibold">Value movement</h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={series} margin={{ left: 0, right: 8, top: 4, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                  <XAxis dataKey="date" tick={{ fontSize: 10 }} tickFormatter={(d: string) => d.slice(5)} />
                  <YAxis tick={{ fontSize: 10 }} width={50} />
                  <Tooltip
                    contentStyle={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 12 }}
                  />
                  <Area type="monotone" dataKey="depositValue" name="Deposits" stroke="var(--primary)" fill="var(--primary)" fillOpacity={0.15} />
                  <Area type="monotone" dataKey="commissionValue" name="Recorded commissions" stroke="var(--accent)" fill="var(--accent)" fillOpacity={0.1} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
          <div className="panel-ai p-5">
            <h3 className="mb-4 text-sm font-semibold">Activity volume</h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={series} margin={{ left: 0, right: 8, top: 4, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                  <XAxis dataKey="date" tick={{ fontSize: 10 }} tickFormatter={(d: string) => d.slice(5)} />
                  <YAxis tick={{ fontSize: 10 }} width={30} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 12 }}
                  />
                  <Bar dataKey="signups" name="Signups" fill="var(--primary)" radius={[2, 2, 0, 0]} />
                  <Bar dataKey="positions" name="Positions" fill="var(--accent)" radius={[2, 2, 0, 0]} />
                  <Bar dataKey="deposits" name="Deposits" fill="var(--muted-foreground)" radius={[2, 2, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </ConsoleSection>
      <section className="border-t pt-6"><div className="mb-4 flex justify-between gap-4"><h2 className="text-lg font-semibold">Recent administrative activity</h2><Button asChild size="sm" variant="ghost"><Link to="/admin/activity">View all<ArrowUpRight className="h-4 w-4" /></Link></Button></div>{data.audit.length ? <ul className="divide-y">{data.audit.slice(0,6).map(a => <li key={a.id} className="flex flex-wrap justify-between gap-3 py-3 text-sm"><span className="capitalize">{a.action.replaceAll("_"," ")}</span><time className="text-xs text-muted-foreground">{new Date(a.createdAt).toLocaleString()}</time></li>)}</ul> : <p className="text-sm text-muted-foreground">No administrative activity recorded yet.</p>}</section>
    </div>
  );
}

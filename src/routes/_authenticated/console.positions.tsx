import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { stakingOptions, renewBot, releasePrincipal } from "@/lib/staking.functions";
import { toast } from "sonner";
import { subscriptionState } from "@/lib/staking";
import { consoleOptions } from "@/lib/console";
import { catalogOptions, stakingOpen } from "@/lib/platform";
import { Button } from "@/components/ui/button";
import { DailyEarningsProgress } from "@/components/console/DailyEarningsProgress";
import { StakeCountdown } from "@/components/console/StakeCountdown";
import { Empty, ConsoleSection, Note, StatusPill, money, shortDate } from "@/components/console/parts";

export const Route = createFileRoute("/_authenticated/console/positions")({
  head: () => ({
    meta: [
      { title: "My stakes | Bitkern AI" },
      { name: "description", content: "Track your Bitkern AI stakes, subscription countdowns and rewards." },
      { property: "og:title", content: "My stakes | Bitkern AI" },
      { property: "og:description", content: "Track your Bitkern AI stakes, subscription countdowns and rewards." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Positions,
});

function Positions() {
  const { data: staking } = useSuspenseQuery({ ...stakingOptions, refetchInterval: 60000 });
  const client=useQueryClient();const renew=useServerFn(renewBot);const release=useServerFn(releasePrincipal);
  const { data } = useSuspenseQuery(consoleOptions);
  const { data: catalog } = useSuspenseQuery(catalogOptions);
  const open = stakingOpen(catalog.plans);

  return (
    <ConsoleSection
      title="My stakes"
      intro="Every position records the plan, amount, reward mode and lock-up that apply to it."
      action={
        <Button asChild><Link to="/console/bots">Explore staking bots</Link></Button>
      }
    >
      {!data.leader && !data.isAdmin && (
        <Note>
          Staking opens once you're part of a team. Apply to a leader or accept an invitation from the{" "}
          <Link to="/console/referrals" className="text-primary underline">Referrals</Link> page.
        </Note>
      )}
      {!staking.ready && (
        <Note>
          Staking setup is unavailable. Please contact the operations team.
        </Note>
      )}
      {staking.positions.map(p=><div key={p.id} className="space-y-3 rounded-lg border p-4"><p className="font-semibold">{data.positions.find(x=>x.id===p.id)?.planName}</p><div className="grid gap-2 text-sm sm:grid-cols-3"><p>Daily ROI: {(p.rate*100).toFixed(1)}%</p><p>Earnings credited: {money(p.earned)}</p><p>Next reward: {shortDate(p.nextCycle)}</p><p>Subscription until: {shortDate(p.subscriptionUntil)}</p><p>Principal maturity: {shortDate(p.maturesAt)}</p></div><StakeCountdown subscriptionUntil={p.subscriptionUntil} /><DailyEarningsProgress stake={p} position={data.positions.find(x=>x.id===p.id)} />{p.status==="completed" ? <Button variant="outline" onClick={async()=>{const r=await release({data:{id:p.id}});r.ok?toast.success(r.message):toast.error(r.message);await Promise.all(["staking-workspace","member-console"].map(k=>client.invalidateQueries({queryKey:[k]})));}}>Return matured principal to wallet</Button> : (()=>{const s=subscriptionState(p.subscriptionUntil,p.maturesAt);if(s==="none"||s==="covered_to_maturity")return s==="covered_to_maturity"?<p className="text-xs text-muted-foreground">Subscription covers this stake until maturity.</p>:null;const ended=s==="ended";return <div className="space-y-2">{ended&&<div role="status" className="rounded-md border border-warning/40 bg-warning/10 px-3 py-2 text-sm font-medium text-warning">Subscription ended, rewards paused</div>}{s==="ending_soon"&&<div role="status" className="rounded-md border border-primary/40 bg-primary/10 px-3 py-2 text-sm text-primary">Your bot subscription ends on {shortDate(p.subscriptionUntil)}. Extend now to keep earning without a break.</div>}<Button variant={ended?"default":"outline"} onClick={async()=>{if(!window.confirm(ended?"Renew this bot for 30 days? The subscription fee will be deducted from your Wallet balance.":`Extend this bot by 30 days after ${shortDate(p.subscriptionUntil)}? The subscription fee will be deducted from your Wallet balance.`))return;const r=await renew({data:{id:p.id}});r.ok?toast.success(r.message):toast.error(r.message);await Promise.all(["staking-workspace","member-console"].map(k=>client.invalidateQueries({queryKey:[k]})));}}>{ended?"Renew to continue earning rewards":"Extend bot subscription"}</Button></div>;})()}</div>)}
      {data.positions.length === 0 ? (
        <Empty>You have no stakes yet.</Empty>
      ) : (
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full text-sm">
            <thead className="bg-surface text-left text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-4 py-3">Plan</th>
                <th className="px-4 py-3">Amount</th>
                <th className="px-4 py-3">Network</th>
                <th className="px-4 py-3">Mode</th>
                <th className="px-4 py-3">Lock</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Opened</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {data.positions.map((p) => (
                <tr key={p.id}>
                  <td className="px-4 py-3 font-medium">{p.planName}</td>
                  <td className="px-4 py-3">{money(p.amount, p.asset)}</td>
                  <td className="px-4 py-3 text-muted-foreground">{p.network}</td>
                  <td className="px-4 py-3 capitalize text-muted-foreground">{p.mode}</td>
                  <td className="px-4 py-3 text-muted-foreground">{p.lockDays} days</td>
                  <td className="px-4 py-3"><StatusPill value={p.status} /></td>
                  <td className="px-4 py-3 text-muted-foreground">{shortDate(p.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </ConsoleSection>
  );
}

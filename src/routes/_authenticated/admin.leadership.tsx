import { createFileRoute } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState, type FormEvent } from "react";
import { Network, Search, Users, Award, ArrowRight } from "lucide-react";
import { toast } from "sonner";
import { leadershipOptions, assignDownline, recordReviewedAward, recordAlphaLoyaltyAward } from "@/lib/leadership.functions";
import { canPlaceMember, descendants, commissionLabel, type LeadershipMember } from "@/lib/leadership";
import { GenerationTree } from "@/components/console/GenerationTree";
import { AffiliateProgress } from "@/components/console/AffiliateProgress";
import { adminOptions } from "@/lib/console";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ConsoleSection, Empty, Figure, StatusPill, money, shortDate } from "@/components/console/parts";

export const Route = createFileRoute("/_authenticated/admin/leadership")({
  head: () => ({ meta: [
    { title: "Leadership & commissions | BITKERN AI Operations" },
    { name: "description", content: "Manage Alpha downlines, multi-generation placement and first-deposit commissions." },
    { property: "og:title", content: "Leadership & commissions | BITKERN AI Operations" },
    { property: "og:description", content: "Manage multi-generation Alpha teams and first-deposit commissions." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
  ] }),
  loader: ({ context }) => context.queryClient.ensureQueryData(leadershipOptions),
  component: Leadership,
});

function Leadership() {
  const { data } = useSuspenseQuery(leadershipOptions);
  const { data: admin } = useSuspenseQuery(adminOptions);
  const client = useQueryClient();
  const assign = useServerFn(assignDownline);
  const award = useServerFn(recordReviewedAward);
  const loyaltyAward = useServerFn(recordAlphaLoyaltyAward);
  const [search, setSearch] = useState("");
  const [team, setTeam] = useState("all");
  const [placing, setPlacing] = useState<LeadershipMember | null>(null);
  const [rating, setRating] = useState<LeadershipMember | null>(null);
  const [loyaltyTarget, setLoyaltyTarget] = useState<{ member: LeadershipMember; days: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const leaders = data.members.filter(m => m.role === "alpha");
  const nanos = data.members.filter(m => m.role === "nano");
  const participants = data.members;
  const visible = participants.filter(m => (team === "all" || (team === "unassigned" ? !m.leaderId : m.leaderId === team)) && `${m.name} ${m.username}`.toLowerCase().includes(search.toLowerCase()));
  const nameOf = (id: string | null) => data.members.find(m => m.id === id)?.name ?? (id ? "Leader needs review" : "Unassigned");
  async function run(action: () => Promise<{ ok: boolean; message: string }>) {
    setBusy(true);
    try {
      const result = await action();
      if (result.ok) {
        toast.success(result.message); setPlacing(null); setRating(null);
        await Promise.all([client.invalidateQueries({ queryKey: ["leadership"] }), client.invalidateQueries({ queryKey: ["admin-console"] }), client.invalidateQueries({ queryKey: ["member-console"] })]);
      } else toast.error(result.message);
    } catch { toast.error("We couldn't save this change."); }
    finally { setBusy(false); }
  }
  function submitPlacement(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); if (!placing) return;
    const v = new FormData(e.currentTarget), leaderId = String(v.get("leader"));
    if (!window.confirm(`Move ${placing.name} from ${nameOf(placing.leaderId)} to ${nameOf(leaderId)} immediately?`)) return;
    void run(() => assign({ data: { memberId: placing.id, leaderId, reason: String(v.get("reason") ?? "") } }));
  }
  function submitLoyalty(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); if (!loyaltyTarget) return;
    const v = new FormData(e.currentTarget);
    void run(() => loyaltyAward({ data: { alphaId: loyaltyTarget.member.id, milestoneDays: loyaltyTarget.days, asset: String(v.get("asset") ?? ""), reason: String(v.get("reason") ?? "") } }));
  }
  function submitRate(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); if (!rating) return;
    const v = new FormData(e.currentTarget);
    void run(() => award({ data: { alphaId: rating.id, category: String(v.get("category")), amount: Number(v.get("amount")), asset: String(v.get("asset")), reason: String(v.get("reason") ?? "") } }));
  }
  if (data.status !== "ready") return <ConsoleSection title="Leadership"><Empty>{data.status === "setup_required" ? "Leadership setup is required on this backend." : "Leadership is unavailable right now."}</Empty><Button onClick={() => void client.invalidateQueries({ queryKey: ["leadership"] })}>Retry</Button></ConsoleSection>;
  return <div className="space-y-8">
    <div className="flex items-center gap-3"><Network className="h-7 w-7 text-primary"/><div><h1 className="text-2xl font-semibold">Leadership</h1><p className="text-sm text-muted-foreground">Alpha teams · Nano downlines · Deposit commissions</p></div></div>
      <div className="grid gap-4 sm:grid-cols-3"><Figure label="Alpha leaders" value={String(leaders.length)}/><Figure label="Assigned users" value={String(participants.filter(m => m.leaderId).length)}/><Figure label="Unassigned" value={String(participants.filter(m => !m.leaderId).length)}/></div>
    <ConsoleSection title="Alpha teams">
      {leaders.length === 0 ? <Empty>No Alpha leaders yet.</Empty> : <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{leaders.map(l => {
        const downline = descendants(data.members,l.id);
        const earnings = admin.commissions.filter(c => c.memberId === l.id && ["eligible", "paid"].includes(c.status));
        return <article key={l.id} className="space-y-4 rounded-lg border bg-surface/50 p-5">
          <div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="break-words font-semibold">{l.name}</p><p className="break-all font-mono text-xs text-muted-foreground">@{l.username}</p></div><StatusPill value={l.status}/></div>
          <div className="grid grid-cols-2 gap-4 border-y py-4"><div><p className="text-xs text-muted-foreground">Downline</p><p className="text-xl font-semibold">{downline.length}</p><p className="text-xs text-muted-foreground">{downline.filter(m => m.activeStaker).length} active stakers</p></div><div><p className="text-xs text-muted-foreground">Deposit commission</p><p className="text-xl font-semibold">10%</p><p className="text-xs text-muted-foreground">First confirmed deposit only</p></div></div>
          <div className="space-y-2 text-xs text-muted-foreground">
            <p>Earned: {earnings.length === 0 ? money(0) : [...new Set(earnings.map(c => c.asset))].map(asset => money(earnings.filter(c => c.asset === asset).reduce((s,c) => s+c.amount,0), asset)).join(" · ")}</p>
            <p>Cumulative completed loyalty stakers · 100 required per milestone</p>
            {([90,180,365] as const).map(days => {
              const count = data.loyalty[l.id]?.[days === 90 ? "days90" : days === 180 ? "days180" : "days365"] ?? 0;
              const claim = data.loyaltyClaims.find(c => c.alphaId === l.id && c.milestoneDays === days);
              const amount = days === 90 ? "$1,000" : days === 180 ? "$3,000" : "$10,000";
              return <div key={days} className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-2">
                <span>{days} days · {count}/100 · {amount}</span>
                {claim ? <span className="capitalize">{claim.status === "pending" ? "Pending review" : claim.status}</span> : <Button size="sm" variant="outline" disabled={l.status !== "active" || count < 100 || busy} onClick={() => setLoyaltyTarget({ member: l, days })}>Record claim</Button>}
              </div>;
            })}
            <p>Claims are one-time, qualification-checked by the database, and remain pending until separately approved.</p>
          </div>
          <div className="flex flex-wrap gap-2"><Button size="sm" variant="outline" onClick={() => setTeam(l.id)}><Users/>View team</Button><Button size="sm" variant="outline" disabled={l.status !== "active"} onClick={() => setRating(l)}><Award/>Reviewed award</Button></div>
        </article>;
      })}</div>}
    </ConsoleSection>
    <ConsoleSection title="Team placement">
      <div className="flex flex-wrap gap-3"><div className="relative min-w-0 flex-1"><Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground"/><Input aria-label="Search downlines" placeholder="Name or username" value={search} onChange={e => setSearch(e.target.value)} className="pl-9"/></div><select aria-label="Filter Alpha team" value={team} onChange={e => setTeam(e.target.value)} className="max-w-full rounded-md border bg-background px-3 text-sm"><option value="all">All users</option><option value="unassigned">Unassigned</option>{leaders.map(l => <option key={l.id} value={l.id}>{l.name}</option>)}</select></div>
      {visible.length === 0 ? <Empty>No users in this group.</Empty> : <ul className="divide-y rounded-lg border">{visible.map(m => <li key={m.id} className="flex flex-wrap items-center justify-between gap-4 p-4"><div className="min-w-0"><p className="break-words font-medium">{m.name} <span className="text-xs text-muted-foreground">@{m.username}</span></p><p className="mt-1 text-xs text-muted-foreground">{nameOf(m.leaderId)} · {m.leaderId ? "Team joined" : "Registered"} {shortDate(m.joinedAt)} · {m.activeStaker ? "Active staker" : "No active stake"}</p></div><div className="flex items-center gap-3"><StatusPill value={m.status}/><Button variant="outline" size="sm" disabled={m.status !== "active" || !leaders.some(l => l.status === "active")} onClick={() => setPlacing(m)}><ArrowRight/>{m.leaderId ? "Move" : "Assign"}</Button></div></li>)}</ul>}
    </ConsoleSection>
    <Dialog open={!!placing} onOpenChange={open => !open && setPlacing(null)}><DialogContent>{placing && <form onSubmit={submitPlacement} className="space-y-4"><DialogHeader><DialogTitle>{placing.leaderId ? "Move" : "Assign"} {placing.name}</DialogTitle></DialogHeader><p className="text-sm text-muted-foreground">Current leader: {nameOf(placing.leaderId)}</p><Label htmlFor="placement-leader">New Alpha leader</Label><select id="placement-leader" name="leader" required className="h-10 w-full rounded-md border bg-background px-3" defaultValue=""><option value="" disabled>Select Alpha</option>{leaders.filter(l => l.id !== placing.leaderId && canPlaceMember(data.members,placing,l)).map(l => <option key={l.id} value={l.id}>{l.name} (@{l.username})</option>)}</select><Label htmlFor="placement-reason">Reason</Label><Input id="placement-reason" name="reason" required minLength={3} maxLength={500}/><Button disabled={busy}>Confirm placement</Button></form>}</DialogContent></Dialog>
    <Dialog open={!!loyaltyTarget} onOpenChange={open => !open && !busy && setLoyaltyTarget(null)}><DialogContent>{loyaltyTarget && <form onSubmit={submitLoyalty} className="space-y-4"><DialogHeader><DialogTitle>Record {loyaltyTarget.days}-day loyalty award · {loyaltyTarget.member.name}</DialogTitle></DialogHeader><p className="text-sm text-muted-foreground">Fixed whitepaper award: {loyaltyTarget.days === 90 ? "$1,000" : loyaltyTarget.days === 180 ? "$3,000" : "$10,000"}. The database rechecks the 100-person qualification and prevents a second claim. Select the asset that represents the whitepaper-denominated amount; no conversion is assumed.</p><Label htmlFor="loyalty-asset">Payout asset</Label><Input id="loyalty-asset" name="asset" required pattern="[A-Z0-9]{2,12}" maxLength={12} placeholder="Enter approved asset symbol" /><Label htmlFor="loyalty-reason">Claim reason</Label><Input id="loyalty-reason" name="reason" required minLength={10} maxLength={1000} defaultValue={`Whitepaper project loyalty milestone: ${loyaltyTarget.days} days; 100+ cumulative qualified direct stakers.`}/><p className="text-xs text-muted-foreground">Creates a pending reviewed commission and audit record only. No wallet credit or transfer occurs.</p><Button disabled={busy}>Record pending loyalty claim</Button></form>}</DialogContent></Dialog>
    <Dialog open={!!rating} onOpenChange={open => !open && setRating(null)}><DialogContent>{rating && <form onSubmit={submitRate} className="space-y-4"><DialogHeader><DialogTitle>Reviewed award · {rating.name}</DialogTitle></DialogHeader><Label htmlFor="award-category">Category</Label><select id="award-category" name="category" className="h-10 w-full rounded-md border bg-background px-3"><option value="milestone">Team milestone</option><option value="loyalty">Project loyalty</option><option value="marketing">Regional marketing</option><option value="qualitative">Qualitative contribution</option><option value="lineage">Lineage reward</option></select><Label htmlFor="award-amount">Amount</Label><Input id="award-amount" name="amount" type="number" min="0.00000001" step="any" required/><Label htmlFor="award-asset">Asset</Label><Input id="award-asset" name="asset" required pattern="[A-Z0-9]{2,20}" defaultValue="USDT"/><Label htmlFor="rate-reason">Review reason</Label><Input id="rate-reason" name="reason" required minLength={10} maxLength={1000}/><p className="text-xs text-muted-foreground">Recorded as pending, separate from earned balances. No funds move.</p><Button disabled={busy}>Record reviewed award</Button></form>}</DialogContent></Dialog>
    <ConsoleSection title="Generation network"><GenerationTree members={data.members} rootId={team !== "all" && team !== "unassigned" ? team : undefined} search={search}/></ConsoleSection>
    {team !== "all" && team !== "unassigned" && <AffiliateProgress directCount={data.members.filter(m => m.leaderId === team).length} networkCount={descendants(data.members,team).length} directStakers={data.members.filter(m => m.leaderId === team && m.activeStaker).length} networkStakers={descendants(data.members,team).filter(m => m.activeStaker).length} loyaltyStakers={data.loyalty[team]}/>}
    <ConsoleSection title="Commission sources">{admin.commissions.length === 0 ? <Empty>No commission or reviewed award records.</Empty> : <ul className="divide-y rounded-lg border">{admin.commissions.map(c => <li key={c.id} className="flex flex-wrap justify-between gap-3 p-4 text-sm"><div><p>{admin.members.find(m => m.id === c.memberId)?.name ?? "Alpha"} · {commissionLabel(c.category)}</p><p className="break-all text-xs text-muted-foreground">{c.depositId ? `Deposit ${c.depositId}` : c.reason || "Historical record"}</p></div><span>{money(c.amount,c.asset)} · {c.status}</span></li>)}</ul>}</ConsoleSection>
  </div>;
}
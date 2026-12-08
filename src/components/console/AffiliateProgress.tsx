import { Award, Clock, Network, Users } from "lucide-react";
import { lineageRate, loyaltyTargets, milestoneTargets } from "@/lib/leadership";
import { ConsoleSection } from "./parts";

const recruitTargets = [
  { members: 20, name: "Rising Star Recruit", level: "Recognized Emerging Affiliate Builder" },
  { members: 50, name: "Silver Star Recruit", level: "Established Regional Network Anchor" },
  { members: 100, name: "Gold Star Recruit", level: "Elite Tier-1 Customer Coordinator" },
  { members: 500, name: "Platinum Star Recruit", level: "Master Institutional Liquidity Partner" },
  { members: 1000, name: "Diamond Star Recruit", level: "Apex Global Distribution Architect" },
];

export function AffiliateProgress({ directCount, networkCount, directStakers, networkStakers, loyaltyStakers = { days90: 0, days180: 0, days365: 0 } }: { directCount: number; networkCount: number; directStakers: number; networkStakers: number; loyaltyStakers?: { days90: number; days180: number; days365: number } }) {
  const currentLineageRate = lineageRate(networkStakers);
  const completedCounts = { 90: loyaltyStakers.days90, 180: loyaltyStakers.days180, 365: loyaltyStakers.days365 };
  return <ConsoleSection title="Alpha leadership programme">
    <div className="grid gap-4 md:grid-cols-2">
      <article className="space-y-4 rounded-lg border p-5">
        <Network className="h-7 w-7 text-primary"/>
        <h3 className="font-semibold">Lineage downline bonus</h3>
        <p className="text-sm text-muted-foreground">Your tier is determined by active stakers across your entire team tree, not direct referrals alone.</p>
        <div className="flex items-end justify-between gap-3">
          <div><p className="text-xs text-muted-foreground">Whole-network active stakers</p><p className="font-mono text-3xl font-semibold">{networkStakers}</p></div>
          <p className="font-mono text-3xl font-semibold text-primary">{currentLineageRate}%</p>
        </div>
        <p className="text-xs text-muted-foreground">White paper tier: 1–19: 1% · 20–39: 2% · 40–59: 3% · 60–79: 4% · 80–99: 5% · 100–119: 6% · 120–139: 7% · 140–159: 8% · 160–179: 9% · 180+: 10%.</p>
        <p className="text-xs text-muted-foreground">This shows your qualification tier. Lineage credit distribution is not activated until the payout allocation rules are defined.</p>
      </article>
      <article className="space-y-4 rounded-lg border p-5">
        <Award className="h-7 w-7 text-primary"/>
        <h3 className="font-semibold">Team milestone rewards</h3>
        <p className="text-xs text-muted-foreground">{directCount} direct members · {networkCount} members across your team tree</p>
        <ul className="space-y-3">{milestoneTargets.map(t => <li key={t.members}><div className="flex justify-between gap-2 text-xs"><span>{t.members} team members</span><span>${t.award.toLocaleString()}</span></div><progress aria-label={`${t.members} team member milestone progress`} value={Math.min(networkCount,t.members)} max={t.members} className="mt-1 h-1.5 w-full accent-primary"/></li>)}</ul>
        <p className="text-xs text-muted-foreground">Milestone rewards are one-time treasury injections. Progress is informational until milestone claims and treasury approval are connected.</p>
      </article>
      <article className="space-y-4 rounded-lg border p-5">
        <Users className="h-7 w-7 text-primary"/>
        <h3 className="font-semibold">Recruit growth badges</h3>
        <p className="text-sm text-muted-foreground">These tiers use direct active stakers only, as specified in the white paper.</p>
        <p className="font-mono text-2xl font-semibold">{directStakers} <span className="text-xs font-sans font-normal text-muted-foreground">direct active stakers</span></p>
        <ul className="space-y-3">{recruitTargets.map(t => <li key={t.members}><div className="flex justify-between gap-2 text-xs"><span>{t.name}</span><span>{t.members.toLocaleString()}</span></div><progress aria-label={`${t.name} direct active staker progress`} value={Math.min(directStakers,t.members)} max={t.members} className="mt-1 h-1.5 w-full accent-primary"/><p className="text-[10px] text-muted-foreground">{t.level}</p></li>)}</ul>
        <p className="text-xs text-muted-foreground">Recognition is shown as progress; badge issuance remains subject to verified active-staker records.</p>
      </article>
      <article className="space-y-4 rounded-lg border p-5">
        <Clock className="h-7 w-7 text-primary"/>
        <h3 className="font-semibold">Project loyalty bonus</h3>
        <p className="text-sm text-muted-foreground">Cumulative qualification: each directly referred person counts once after completing a staking position lasting at least the milestone duration. Completed positions continue to count after maturity and principal release.</p>
        <ul className="space-y-3">{loyaltyTargets.map(t => <li key={t.days} className="border-b pb-2 text-xs"><div className="flex justify-between gap-2"><span>{t.days}-day milestone · ${t.award.toLocaleString()}</span><span>{completedCounts[t.days as 90 | 180 | 365]} / 100</span></div><progress aria-label={`{t.days}-day loyalty qualification`} value={Math.min(completedCounts[t.days as 90 | 180 | 365],100)} max={100} className="mt-1 h-1.5 w-full accent-primary"/></li>)}</ul>
        <p className="text-xs text-muted-foreground">Progress uses completed positions attributed to this Alpha when each position started. Historical positions without a reliable referral snapshot are excluded. Rewards remain subject to admin review; progress does not move funds.</p>
      </article>
    </div>
    <article className="mt-4 space-y-3 rounded-lg border p-5">
      <h3 className="font-semibold">Executive perks and retention rewards</h3>
      <p className="text-sm text-muted-foreground">Alpha programme benefits include regional marketing budgets, optional corporate demo trading allocations, VIP corporate support, early-access beta testing and private executive invitations. Eligibility and fulfilment require operational review.</p>
      <p className="text-sm text-muted-foreground">The liquidity retention reward is stated as 10% of current team holdings, adjusted for holding stability and team-wide withdrawal frequency. It is not calculated because the white paper does not provide the measurement period or calculation formula.</p>
      <p className="text-xs text-muted-foreground">A one-time shared prize pool is also specified upon Alpha upgrade; it must be administered through a recorded treasury award rather than assumed as a wallet credit.</p>
    </article>
  </ConsoleSection>;
}
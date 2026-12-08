import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { consoleOptions } from "@/lib/console";
import { Link } from "@tanstack/react-router";
import {
  ArrowUpRight,
  Check,
  Layers,
  Users,
  Wallet,
  Award,
  ShieldCheck,
  Gift,
  Activity,
} from "lucide-react";
import { Empty, StatusPill, money, shortDate } from "@/components/console/parts";
import { cn } from "@/lib/utils";
import { catalogOptions } from "@/lib/platform";
import { BotLibrary } from "@/components/console/BotLibrary";
import { RoiCalculator } from "@/components/console/RoiCalculator";
import { BotArt } from "@/components/console/BotArt";
import { accountSetup } from "@/lib/account-setup";
import { Button } from "@/components/ui/button";
import { earningsBalance, walletBalance } from "@/lib/balance";
import { withdrawalOptions } from "@/components/console/EarningsWithdrawal";
import { RecentStakes } from "@/components/console/RecentStakes";
import { stakingOptions } from "@/lib/staking.functions";
import { BalanceCards } from "@/components/console/BalanceCards";

export const Route = createFileRoute("/_authenticated/console/")({
  loader: ({ context }) => context.queryClient.ensureQueryData(catalogOptions),
  head: () => ({
    meta: [
      { title: "Dashboard | Bitkern AI Console" },
      {
        name: "description",
        content: "Your Bitkern AI positions, funding records, referrals and rewards in one place.",
      },
      { property: "og:title", content: "Dashboard | Bitkern AI Console" },
      {
        property: "og:description",
        content: "Your Bitkern AI positions, funding records, referrals and rewards in one place.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Overview,
});

function Overview() {
  const { data } = useSuspenseQuery(consoleOptions);
  const { data: catalog } = useSuspenseQuery(catalogOptions);
  const { data: withdrawal } = useSuspenseQuery(withdrawalOptions);
  const { data: staking } = useSuspenseQuery({ ...stakingOptions, refetchInterval: 60000 });
  const staked = data.positions
    .filter((p) => ["active", "locked"].includes(p.status))
    .reduce((s, p) => s + p.amount, 0);
  const activePositions = data.positions.filter((p) =>
    ["active", "locked"].includes(p.status),
  ).length;
  const pendingDeposits = data.deposits.filter((d) =>
    ["pending", "awaiting_confirmation"].includes(d.status),
  ).length;
  const earned = earningsBalance(data);
  const wallet = walletBalance(data);
  const isAlpha = data.roles.includes("alpha");
  const firstName = data.profile.displayName.split(" ")[0] || "there";

  const steps = [
    {
      done: Boolean(data.profile.username && data.profile.displayName),
      label: "Complete your profile",
      to: "/console/profile" as const,
    },
    ...accountSetup(data),
  ];
  const doneCount = steps.filter((s) => s.done).length;
  const pct = Math.round((doneCount / steps.length) * 100);

  const recent = [
    ...data.positions.map((p) => ({
      id: p.id,
      title: p.planName,
      sub: `${p.asset} · ${p.network}`,
      amount: money(p.amount, p.asset),
      status: p.status,
      at: p.createdAt,
      kind: "Stake",
    })),
    ...data.deposits.map((d) => ({
      id: d.id,
      title: "Deposit",
      sub: d.network,
      amount: money(d.amount, d.asset),
      status: d.status,
      at: d.createdAt,
      kind: "In",
    })),
    ...data.withdrawals.map((w) => ({
      id: w.id,
      title: "Withdrawal",
      sub: w.network,
      amount: money(w.amount, w.asset),
      status: w.status,
      at: w.createdAt,
      kind: "Out",
    })),
  ]
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, 6);

  return (
    <div className="space-y-6">
      <section className="space-y-6 border-b pb-7">
        <div className="flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h1 className="text-2xl font-semibold sm:text-3xl">Good to see you, {firstName}.</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              {isAlpha ? "Your account and team at a glance." : "Your account at a glance."}
            </p>
          </div>
          <BotArt variant={1} className="hidden h-24 w-24 shrink-0 sm:block" />
        </div>
        <BalanceCards staked={staked} earned={earned} wallet={wallet} available={withdrawal.ready ? withdrawal.available : null} activePositions={activePositions} />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <QuickAction to="/console/bots" icon={Layers} label="Choose bot" />
          <QuickAction to="/console/funding" icon={Wallet} label="Fund" />
          <QuickAction to="/console/referrals" icon={Users} label={isAlpha ? "My team" : "My leader"} />
          <QuickAction to="/console/badges" icon={Award} label="Badges" />
        </div>
      </section>

      <RecentStakes positions={data.positions} subscriptions={staking.positions} />

      <BotLibrary plans={catalog.plans} acceptedTeam={Boolean(data.leader)} adminExempt={data.roles.includes("admin")} compact />

      <RoiCalculator plans={catalog.plans} />

      {/* Stats */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat icon={Layers} label="Active positions" value={String(activePositions)} />
        <Stat icon={Wallet} label="Pending funding" value={String(pendingDeposits)} />
        {isAlpha ? (
          <Stat
            icon={Users}
            label="Team members"
            value={String(data.referral.direct)}
            hint={`${data.referral.total} network-wide`}
          />
        ) : (
          <Stat icon={Users} label="Direct referrals" value={data.referral.status === "ready" ? String(data.referral.direct) : "Unavailable"} hint="Your direct referral network" />
        )}
        <Stat icon={Gift} label="Rewards paid" value={money(earned, "USD")} />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        {/* Getting started */}
        {!data.roles.includes("admin") && <section className="panel-ai p-6">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-semibold">Getting started</h2>
              <p className="text-sm text-muted-foreground">
                {doneCount} of {steps.length} steps complete
              </p>
            </div>
            <Ring pct={pct} />
          </div>
          <ul className="mt-5 space-y-2">
            {steps.map((s) => (
              <li key={s.label}>
                <Link
                  to={s.to}
                  className={cn(
                    "flex items-center gap-3 rounded-lg border px-4 py-3 text-sm transition-colors hover:border-primary/40",
                    s.done && "opacity-70",
                  )}
                >
                  <span
                    className={cn(
                      "grid h-6 w-6 shrink-0 place-items-center rounded-full border",
                      s.done
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-muted-foreground/40",
                    )}
                  >
                    {s.done && <Check className="h-3.5 w-3.5" />}
                  </span>
                  <span className={cn("flex-1", s.done && "line-through")}>{s.label}</span>
                  {!s.done && <ArrowUpRight className="h-4 w-4 text-muted-foreground" />}
                </Link>
              </li>
            ))}
          </ul>
        </section>}

        <div className="space-y-6">
          {/* Team */}
          <section className="panel-ai p-6">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Users className="h-4 w-4" />
              {isAlpha ? "Your team" : "Your Leader"}
            </div>
            {isAlpha ? (
              <p className="mt-3 text-sm">
                <span className="text-2xl font-semibold">{data.referral.direct}</span>{" "}
                <span className="text-muted-foreground">direct members</span>
              </p>
            ) : data.leader ? (
              <div className="mt-3 flex items-center gap-3">
                <span className="grid h-10 w-10 place-items-center rounded-full bg-accent/15 font-semibold text-accent">
                  {data.leader.name.slice(0, 1).toUpperCase()}
                </span>
                <div>
                  <p className="font-medium">{data.leader.name}</p>
                  <p className="font-mono text-xs text-muted-foreground">@{data.leader.username}</p>
                </div>
              </div>
            ) : (
              <>
                <p className="mt-3 text-sm text-muted-foreground">
                  Apply and join a leader's team, or accept their invitation.
                </p>
                <Button asChild size="sm" className="mt-4"><Link to="/console/referrals">Join a team</Link></Button>
              </>
            )}
            {isAlpha && (
              <div className="mt-5 rounded-lg border border-dashed px-4 py-3 text-xs text-muted-foreground">
                Invitation code{" "}
                <span className="ml-1 font-mono text-sm text-primary">
                  {data.profile.referralCode}
                </span>
              </div>
            )}
          </section>

          {/* Identity */}
          <section className="panel-ai flex items-start gap-4 p-6">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
            <div className="flex-1">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-semibold">Identity check</h2>
                <StatusPill value={data.kycStatus} />
              </div>
              <p className="mt-1 text-sm text-muted-foreground">
                {data.kycStatus === "approved"
                  ? "Your identity is verified."
                  : "Required before deposits, staking or withdrawals."}
              </p>
            </div>
          </section>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <section className="panel-ai p-6">
          <div className="mb-4 flex items-center gap-2">
            <Activity className="h-4 w-4 text-primary" />
            <h2 className="text-lg font-semibold">Recent activity</h2>
          </div>
          {recent.length === 0 ? (
            <Empty>Nothing yet. Your stakes, deposits and withdrawals will show here.</Empty>
          ) : (
            <ul className="divide-y">
              {recent.map((r) => (
                <li key={r.id} className="flex items-center gap-3 py-3 text-sm">
                  <span className="grid h-9 w-9 place-items-center rounded-lg bg-muted font-mono text-[10px] uppercase">
                    {r.kind}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{r.title}</p>
                    <p className="text-xs text-muted-foreground">
                      {r.sub} · {shortDate(r.at)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-mono">{r.amount}</p>
                    <StatusPill value={r.status} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="panel-ai p-6">
          <div className="mb-4 flex items-center gap-2">
            <Gift className="h-4 w-4 text-accent" />
            <h2 className="text-lg font-semibold">Airdrops</h2>
          </div>
          {data.airdrops.length === 0 ? (
            <Empty>No airdrop is open right now.</Empty>
          ) : (
            <ul className="space-y-3">
              {data.airdrops.map((a) => (
                <li
                  key={a.id}
                  className="flex items-center justify-between gap-3 rounded-lg border px-4 py-3 text-sm"
                >
                  <span>{a.title}</span>
                  <span className="font-mono text-muted-foreground">
                    {money(a.amount, a.asset)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

function QuickAction({
  to,
  icon: Icon,
  label,
}: {
  to:
    | "/console/bots"
    | "/console/positions"
    | "/console/funding"
    | "/console/referrals"
    | "/console/badges";
  icon: typeof Layers;
  label: string;
}) {
  return (
    <Link
      to={to}
      className="group flex flex-col gap-3 rounded-lg border bg-card p-3 sm:p-4 transition-colors hover:border-primary/50 hover:bg-primary/5"
    >
      <span className="grid h-9 w-9 place-items-center rounded-lg bg-primary/10 text-primary">
        <Icon className="h-4 w-4" />
      </span>
      <span className="flex items-center justify-between text-sm font-medium">
        {label}
        <ArrowUpRight className="h-3.5 w-3.5 text-muted-foreground transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
      </span>
    </Link>
  );
}

function Stat({
  icon: Icon,
  label,
  value,
  hint,
}: {
  icon: typeof Layers;
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <div className="panel-ai p-4 sm:p-5">
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <Icon className="h-3.5 w-3.5" />
        {label}
      </div>
      <p className="mt-2 truncate font-mono text-xl font-semibold sm:text-2xl">{value}</p>
      {hint && <p className="mt-0.5 text-[11px] text-muted-foreground">{hint}</p>}
    </div>
  );
}

function Ring({ pct }: { pct: number }) {
  const r = 22,
    c = 2 * Math.PI * r;
  return (
    <svg
      viewBox="0 0 56 56"
      className="h-14 w-14 -rotate-90"
      role="img"
      aria-label={`${pct}% complete`}
    >
      <circle cx="28" cy="28" r={r} fill="none" stroke="var(--muted)" strokeWidth="5" />
      <circle
        cx="28"
        cy="28"
        r={r}
        fill="none"
        stroke="var(--primary)"
        strokeWidth="5"
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={c - (pct / 100) * c}
      />
      <text
        x="28"
        y="28"
        textAnchor="middle"
        dominantBaseline="central"
        transform="rotate(90 28 28)"
        className="fill-foreground font-mono text-[11px]"
      >
        {pct}%
      </text>
    </svg>
  );
}

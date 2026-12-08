import { createFileRoute, Link } from "@tanstack/react-router";
import { BrainCircuit, Radar, Cpu, Network, ArrowUpRight, ShieldCheck, Lock, Eye, Check, Wallet, ArrowRight } from "lucide-react";
import hero from "@/assets/hero-ai.jpg";
import { meta } from "@/components/site/SiteShell";
import { ShaderBackground } from "@/components/site/ShaderBackground";
import { plans, usd, flow } from "@/lib/site-data";
import { planDailyRate } from "@/lib/roi";
import { botTrialDays } from "@/lib/bot-trial";
import roboticHero from "@/assets/robotic-blockchain.jpg";
import { Button } from "@/components/ui/button";
import { BotArt } from "@/components/console/BotArt";
import { teamManagement } from "@/lib/team-management";
import { TelegramSupportButton } from "@/components/site/TelegramSupportButton";

export const Route = createFileRoute("/")({
  head: () => meta("AI-Powered Staking Intelligence", "Bitkern AI pairs machine intelligence with multi-chain Proof of Stake infrastructure to allocate, monitor and manage digital asset staking."),
  component: Index,
});

const chains = ["Ethereum", "Solana", "Cosmos", "Polkadot", "Avalanche", "Cardano"];

function Index() {
  return (
    <div className="robotic-landing">
      {/* HERO */}
      <section className="relative overflow-hidden">
        <img src={roboticHero} alt="Robotic intelligence core connected to crystalline blockchain nodes" width={1920} height={1080} fetchPriority="high" className="robotic-hero-image absolute inset-0 h-[620px] w-full object-cover md:h-[660px]" />
        <div className="pointer-events-none absolute inset-0 opacity-15"><ShaderBackground className="absolute inset-0" /></div>
        <div className="robotic-hero-shade absolute inset-0" />
        <div className="robotic-scan pointer-events-none absolute inset-x-0 top-0 h-px" />
        <div className="relative mx-auto max-w-6xl px-6 pb-10 pt-16 md:pt-24">
          <p className="mb-6 flex items-center gap-3 font-mono text-xs uppercase text-cyan"><Cpu className="h-4 w-4" /> AI intelligence / Blockchain infrastructure</p>
          <h1 className="max-w-xl text-5xl font-semibold leading-[1.08] md:text-7xl">
            Bitkern AI<span className="mt-3 block text-3xl font-medium text-primary md:text-4xl">Intelligence. On chain.</span>
          </h1>
          <p className="mt-6 max-w-md text-base text-muted-foreground md:text-lg">
            AI staking bots. Connected blockchain networks. Choose your engine and keep your allocations, rewards and progress in one place.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild size="lg"><Link to="/register" search={{ ref: "" }}>Request access <ArrowUpRight className="h-4 w-4" /></Link></Button>
            <Button asChild variant="outline" size="lg"><Link to="/staking/plans">Explore AI bots <Cpu className="h-4 w-4" /></Link></Button>
          </div>
          <div className="mt-8 flex gap-6 font-mono text-[10px] uppercase text-muted-foreground"><span>01 / Select</span><span>02 / Allocate</span><span>03 / Track</span></div>

          {/* Conceptual investment journey, not account activity */}
          <div className="relative mx-auto mt-16 max-w-6xl border-y border-primary/25 bg-background/90 text-left backdrop-blur-md">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b px-6 py-4">
              <p className="text-sm font-medium">Your capital. AI intelligence. On-chain proof.</p>
              <span className="font-mono text-[10px] uppercase text-muted-foreground">Concept overview</span>
            </div>
            <div className="grid items-center md:grid-cols-[1fr_1.2fr_1fr]">
              <div className="px-6 py-8 md:px-8">
                <div className="mb-5 flex items-center gap-3"><Wallet className="h-5 w-5 text-primary" strokeWidth={1.5} /><span className="font-mono text-xs text-muted-foreground">01 / YOUR CHOICE</span></div>
                <h2 className="text-xl font-semibold">Start with your plan</h2>
                <p className="mt-3 text-sm text-muted-foreground">Choose an allocation and lock-up period that fit your goals.</p>
                <div className="mt-6 flex items-center gap-2 text-xs text-primary"><span>Capital enters the strategy</span><ArrowRight className="h-4 w-4" /></div>
              </div>
              <div className="relative isolate flex min-h-64 flex-col justify-end overflow-hidden border-y px-6 py-7 md:border-x md:border-y-0">
                <img src={hero} alt="Neural intelligence connecting blockchain networks" width={1920} height={1088} className="absolute inset-0 -z-20 h-full w-full object-cover opacity-30 dark:opacity-60" />
                <div className="absolute inset-0 -z-10 bg-gradient-to-t from-background via-background/50 to-background/10" />
                <div className="mb-3 flex items-center gap-2"><BrainCircuit className="h-5 w-5 text-cyan" /><span className="font-mono text-xs text-cyan">02 / AI INTELLIGENCE</span></div>
                <h2 className="text-xl font-semibold">A strategy, not a guess</h2>
                <p className="mt-3 text-sm text-muted-foreground">AI evaluates network health and validator risk to guide staking allocations.</p>
                <div className="mt-5 flex flex-wrap gap-x-4 gap-y-2 border-t border-primary/25 pt-3 font-mono text-[10px] text-cyan"><span>NETWORK HEALTH</span><span>RISK ANALYSIS</span><span>ALLOCATION</span></div>
              </div>
              <div className="px-6 py-8 md:px-8">
                <div className="mb-5 flex items-center gap-3"><ShieldCheck className="h-5 w-5 text-primary" strokeWidth={1.5} /><span className="font-mono text-xs text-muted-foreground">03 / YOUR VISIBILITY</span></div>
                <h2 className="text-xl font-semibold">Know where you stand</h2>
                <p className="mt-3 text-sm text-muted-foreground">Track your position and rewards backed by verifiable blockchain events.</p>
                <p className="mt-6 text-xs text-muted-foreground">Network rewards vary. Returns are not guaranteed.</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CHAINS */}
      <section className="border-y py-10">
        <p className="mb-6 text-center font-mono text-[11px] uppercase tracking-[0.25em] text-muted-foreground">Built for Proof of Stake networks</p>
        <div className="mx-auto flex max-w-5xl flex-wrap justify-center gap-x-12 gap-y-4 px-6">
          {chains.map((c) => <span key={c} className="text-xl font-medium text-muted-foreground/70">{c}</span>)}
        </div>
      </section>

      {/* BENTO */}
      <section className="mx-auto max-w-6xl px-6 py-28">
        <div className="mb-16 max-w-2xl">
          <p className="eyebrow mb-4">Intelligence layer</p>
          <h2 className="text-4xl font-semibold md:text-5xl">Inside the <span className="text-primary">intelligence engine.</span></h2>
        </div>
        <div className="grid gap-4 md:grid-cols-6">
          <div className="gradient-border p-8 md:col-span-4">
            <BrainCircuit className="mb-6 h-8 w-8 text-primary" strokeWidth={1.25} />
            <h3 className="text-2xl font-semibold">Neural allocation engine</h3>
            <p className="mt-3 max-w-md text-muted-foreground">Models weigh validator performance, commission, network health and risk to propose how capital is spread across protocols.</p>
            <div className="mt-8 grid grid-cols-3 gap-3">
              {["ETH", "SOL", "ATOM"].map((a, i) => (
                <div key={a} className="rounded-xl border p-4">
                  <p className="font-mono text-xs text-muted-foreground">{a}</p>
                  <div className="mt-3 h-1.5 rounded-full bg-muted"><div className="h-full rounded-full bg-gradient-to-r from-primary to-cyan" style={{ width: `${[60, 30, 10][i]}%` }} /></div>
                </div>
              ))}
            </div>
          </div>
          <div className="glass p-8 md:col-span-2">
            <Radar className="mb-6 h-8 w-8 text-cyan" strokeWidth={1.25} />
            <h3 className="text-xl font-semibold">Predictive risk radar</h3>
            <p className="mt-3 text-sm text-muted-foreground">Detects slashing risk, downtime and anomalies before they reach your position.</p>
          </div>
          <div className="glass p-8 md:col-span-2">
            <Cpu className="mb-6 h-8 w-8 text-cyan" strokeWidth={1.25} />
            <h3 className="text-xl font-semibold">Autonomous rebalancing</h3>
            <p className="mt-3 text-sm text-muted-foreground">AI bots adjust allocations — strictly within each plan's approved rules.</p>
          </div>
          <div className="glass p-8 md:col-span-2">
            <Network className="mb-6 h-8 w-8 text-cyan" strokeWidth={1.25} />
            <h3 className="text-xl font-semibold">Multi-chain view</h3>
            <p className="mt-3 text-sm text-muted-foreground">One intelligence layer across every supported network.</p>
          </div>
          <div className="glass p-8 md:col-span-2">
            <Eye className="mb-6 h-8 w-8 text-cyan" strokeWidth={1.25} />
            <h3 className="text-xl font-semibold">Explainable by design</h3>
            <p className="mt-3 text-sm text-muted-foreground">Every action logged in plain language. No black box.</p>
          </div>
        </div>
      </section>

      {/* PIPELINE */}
      <section className="border-y bg-surface">
        <div className="mx-auto max-w-6xl px-6 py-28">
          <div className="mb-16 flex flex-wrap items-end justify-between gap-6">
            <h2 className="max-w-xl text-4xl font-semibold md:text-5xl">From allocation to <span className="text-primary">on-chain reward.</span></h2>
            <Link to="/technology" className="btn-pill-ghost">Read the architecture</Link>
          </div>
          <ol className="relative grid gap-8 md:grid-cols-7 md:gap-4">
            <div className="absolute left-0 right-0 top-4 hidden h-px bg-gradient-to-r from-transparent via-primary/50 to-transparent md:block" />
            {flow.map(([t, d], i) => (
              <li key={t} className="relative">
                <span className="relative z-10 flex h-8 w-8 items-center justify-center rounded-full border border-primary/50 bg-background font-mono text-xs text-primary">{i + 1}</span>
                <p className="mt-5 text-sm font-medium">{t}</p>
                <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{d}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* BOTS */}
      <section className="mx-auto max-w-6xl px-6 py-28">
        <div className="mb-14 text-center">
          <p className="eyebrow mb-4">AI staking bots</p>
          <h2 className="text-4xl font-semibold md:text-5xl">Four engines. <span className="text-primary">One intelligence.</span></h2>
          <p className="mx-auto mt-4 max-w-xl text-sm text-muted-foreground">Explore allocation ranges, subscription fees and lock-up periods.</p>
        </div>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {plans.map((p, i) => (
            <div key={p.slug} className={`${i === 1 ? "gradient-border" : "glass"} bot-card flex flex-col overflow-hidden p-6`}>
              <div className="flex items-center justify-between">
                <span className="font-mono text-[11px] text-primary">BOT · 0{i + 1}</span>
              </div>
              <BotArt variant={i} className="h-40 w-full" />
              <h3 className="mt-2 text-2xl font-semibold">{p.name}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{p.description}</p>
              <p className="mt-6 font-mono text-sm">{usd(p.min)} <span className="text-muted-foreground">—</span> {usd(p.max)}</p>
              <ul className="mt-6 space-y-2.5 text-sm">
                {[`${p.lockDays}-day lock-up`, `${botTrialDays(p)}-day subscription trial`, `${usd(p.monthlyFee)}/mo after trial`, `${(planDailyRate(p) * 100).toFixed(0)}% ROI`].map((x) => (
                  <li key={x} className="flex gap-2"><Check className="h-4 w-4 text-primary" />{x}</li>
                ))}
              </ul>
              <Link to="/staking/plans" className="mt-8 text-sm font-medium text-primary">Details →</Link>
            </div>
          ))}
        </div>
        <p className="mt-6 text-center text-xs text-muted-foreground">New signups: one subscription trial on one bot. Afterwards, choose a paid subscription to this bot or another. No automatic charge. Principal lock periods still apply.</p>
      </section>

      {/* TRUST */}
      <section className="border-t">
        <div className="mx-auto grid max-w-6xl gap-px overflow-hidden px-6 py-20 md:grid-cols-3">
          {[
            [Lock, "Never your keys", "We will never ask for seed phrases or private keys."],
            [ShieldCheck, "Verified on-chain", "Every movement references a public transaction hash."],
            [Eye, "Radical transparency", "Audits published only when completed — never implied."],
          ].map(([Icon, t, d]) => {
            const I = Icon as typeof Lock;
            return (
              <div key={t as string} className="p-6">
                <I className="mb-4 h-6 w-6 text-primary" strokeWidth={1.25} />
                <p className="text-lg font-medium">{t as string}</p>
                <p className="mt-2 text-sm text-muted-foreground">{d as string}</p>
              </div>
            );
          })}
        </div>
      </section>


      {/* TEAM */}
      <section className="border-y bg-surface">
        <div className="mx-auto max-w-6xl px-6 py-20 md:py-24">
          <div className="mb-10 flex flex-wrap items-end justify-between gap-5">
            <div className="max-w-2xl"><p className="eyebrow mb-4">The people behind Bitkern</p><h2 className="text-3xl font-semibold md:text-4xl">Meet our management team.</h2><p className="mt-4 text-muted-foreground">A team bringing together leadership, infrastructure, technology and customer expertise.</p></div>
            <Link to="/about" className="btn-pill-ghost">Meet the full team <ArrowUpRight className="h-4 w-4" /></Link>
          </div>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-2 md:grid-cols-4 md:gap-5">
            {teamManagement.map(({ name, role, portrait }) => (
              <article key={name} className="group overflow-hidden rounded-lg border bg-card">
                <div className="aspect-[4/5] overflow-hidden bg-muted"><img src={portrait} alt={name} loading="lazy" width={800} height={1000} className="h-full w-full object-cover object-top transition-transform duration-500 group-hover:scale-105 motion-reduce:transform-none" /></div>
                <div className="border-t px-3 py-4 sm:px-5"><h3 className="text-sm font-semibold sm:text-base">{name}</h3><p className="mt-1 text-xs text-muted-foreground sm:text-sm">{role}</p></div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="px-6 pb-28">
        <div className="relative mx-auto max-w-6xl overflow-hidden border-y px-8 py-20 text-center">
          <div className="bg-grid absolute inset-0 opacity-30" />
          <div className="relative">
            <h2 className="mx-auto max-w-2xl text-4xl font-semibold md:text-5xl">Your next move.<br /><span className="text-primary">Powered by intelligence.</span></h2>
            <p className="mx-auto mt-5 max-w-lg text-muted-foreground">Bitkern AI is invitation-only. Request access to join the next onboarding cohort.</p>
            <div className="mt-10 flex flex-wrap justify-center gap-3">
              <Link to="/register" search={{ ref: "" }} className="btn-pill">Request an invitation <ArrowUpRight className="h-4 w-4" /></Link>
              <Link to="/faq" className="btn-pill-ghost">Read the FAQ</Link>
            </div>
          </div>
        </div>
      </section>
      <TelegramSupportButton />
    </div>
  );
}

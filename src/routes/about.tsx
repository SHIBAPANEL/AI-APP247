import { ArrowUpRight, BrainCircuit, Eye, Globe2, Leaf, Network, ShieldCheck, Users } from "lucide-react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { PageHero, Section, PageLinks, meta } from "@/components/site/SiteShell";
import { Button } from "@/components/ui/button";
import { teamManagement } from "@/lib/team-management";


export const Route = createFileRoute("/about")({
  head: () => meta("About Bitkern AI — Company, Team & History", "Discover Bitkern’s company background, management team and history since 2017, alongside Bitkern AI’s vision for sustainable infrastructure and multi-chain staking."),
  component: About,
});

const pillars = [
  { icon: BrainCircuit, title: "AI-assisted intelligence", text: "The platform vision brings network analysis, validator monitoring and risk assessment into one intelligence layer, helping inform allocation decisions across blockchain ecosystems." },
  { icon: Network, title: "Multi-chain architecture", text: "A diversified Proof of Stake approach is designed to consider multiple networks rather than depend on one chain. Network conditions, fees and validator performance remain important to every allocation." },
  { icon: ShieldCheck, title: "Risk-aware allocation", text: "Portfolio monitoring and allocation controls aim to manage exposure to changing market and network conditions. Staking still involves volatility, validator penalties and liquidity constraints; capital is not guaranteed." },
  { icon: Eye, title: "Clear reward accounting", text: "The intended reward framework connects verified network events with understandable account records, so participants can distinguish allocated capital, earned rewards and available balances." },
  { icon: Users, title: "Structured community governance", text: "Nano users have a personal console for their account and bot choices. Alpha leaders support their communities, with leadership nominations reviewed by administrators before an upgrade takes effect." },
];



const history = [
  { year: "2017", title: "Founded in Austria", text: "Foundation of the Bitkern Group and entry into Ethereum and Bitcoin mining. Development of modular container solutions for crypto mining in Austria." },
  { year: "2018", title: "Powered by the Alps", text: "Additional operational sites near Alpine hydropower plants, a retail product tailored to the Austrian market and expansion into Sweden." },
  { year: "2019", title: "Hosting goes international", text: "Launch of professional third-party hosting and customized high-performance computing (HPC) solutions for institutional clients. Expansion into the United States and Asia." },
  { year: "2020", title: "A dedicated US services company", text: "Formation of an IT services company in the United States, focused on operating HPC data centers and providing repair services." },
  { year: "2021", title: "A new home in Switzerland", text: "Establishment of the company headquarters in Switzerland. Development of customized investment concepts for a Swiss asset management company, supporting an investment instrument with a Swiss ISIN." },
  { year: "2022", title: "Strengthening hardware support", text: "Opening of an independent repair center in the United States and expansion of global HPC hardware sales." },
  { year: "2023", title: "Consulting and immersion cooling", text: "Launch of the Consulting Services division, commissioning of the first US immersion-cooling sites and expansion into South America." },
  { year: "2024", title: "A wider operational footprint", text: "Commissioning of the first hydro-mining site in the United States and site expansion into Africa." },
  { year: "2025", title: "Innovation closer to communities", text: "Opening of the Technician Hub in Vienna and launch of Bitkern LITE. Design of a Finnish data center that uses waste heat for local district heating networks." },
  { year: "2026", title: "Introducing Aionas21", text: "Launch of Aionas21, an exclusive service for the distribution of computing power packages." },
];

function About() {
  return (
    <>
      <PageHero eyebrow="Our company" title="Bitkern AI" intro="Connecting digital infrastructure, blockchain networks and artificial intelligence—with a vision for a more transparent, accessible digital economy." />

      <Section>
        <div className="grid gap-10 lg:grid-cols-[1fr_1.6fr] lg:gap-20">
          <div><p className="eyebrow mb-4">Company background</p><h2 className="text-3xl font-semibold md:text-4xl">From infrastructure<br className="hidden md:block" /> to intelligence.</h2></div>
          <div className="space-y-5 text-muted-foreground">
            <p className="text-lg">Founded in Austria and headquartered in Zug, Switzerland, Bitkern is an international provider of crypto mining services and digital infrastructure.</p>
            <p>Its company background spans the development and operation of data centers, crypto mining hardware and hosting services. The business serves private and institutional clients through entry-level solutions and tailored infrastructure concepts for professional market participants.</p>
            <p>The Bitkern AI project brief describes a further direction: an AI-assisted Staking-as-a-Service ecosystem that makes complex multi-chain infrastructure easier to understand and manage through a dedicated participant experience.</p>
            <p className="border-l-2 border-primary/40 pl-4 text-sm">The corporate background here describes Bitkern Group. The Bitkern AI platform vision is presented separately and does not establish a corporate endorsement or verified operational capability.</p>
          </div>
        </div>
      </Section>

      <section className="border-y bg-surface">
        <Section>
          <div className="grid gap-12 md:grid-cols-2 md:gap-20">
            <div><Globe2 className="mb-5 h-7 w-7 text-cyan" /><p className="eyebrow mb-3">Our vision</p><h2 className="mb-5 text-2xl font-semibold">Infrastructure for the next digital era.</h2><p className="text-muted-foreground">To lead the global transition toward sustainable, high-performance computing infrastructure powering the next generation of digital technologies.</p></div>
            <div><Leaf className="mb-5 h-7 w-7 text-primary" /><p className="eyebrow mb-3">Our mission</p><h2 className="mb-5 text-2xl font-semibold">Innovation with lasting value.</h2><p className="text-muted-foreground">Develop efficient, scalable and environmentally responsible data center infrastructure that unlocks the potential of blockchain and artificial intelligence. Combine innovation, sustainable energy use and specialist expertise to create value for partners, communities and the digital economy.</p><p className="mt-4 text-muted-foreground">Empower people to participate in the ongoing digital transformation through professional knowledge and accessible infrastructure.</p></div>
          </div>
        </Section>
      </section>

      <Section>
        <div className="mb-10 max-w-2xl"><p className="eyebrow mb-4">Global presence</p><h2 className="text-3xl font-semibold md:text-4xl">Local expertise. International reach.</h2><p className="mt-5 text-muted-foreground">Bitkern’s corporate footprint brings together legal entities across Switzerland, Austria and the United States, with operations integrated through Bitkern Group AG.</p></div>
        <dl className="grid gap-8 border-y py-8 sm:grid-cols-2 lg:grid-cols-4">
          {[
            ["Austria", "Founding roots"], ["Zug, Switzerland", "Corporate headquarters"], ["6 legal entities", "Across three countries"], ["4 continents", "Data center footprint"],
          ].map(([value, label]) => <div key={label}><dt className="mb-3 text-xs uppercase text-muted-foreground">{label}</dt><dd className="text-xl font-semibold text-primary">{value}</dd></div>)}
        </dl>
      </Section>

      <Section className="pt-0">
        <div className="mb-10 max-w-2xl"><p className="eyebrow mb-4">The Bitkern AI direction</p><h2 className="text-3xl font-semibold md:text-4xl">Five pillars. One connected ecosystem.</h2><p className="mt-5 text-muted-foreground">The project’s architecture focuses on staking infrastructure—not short-term speculative buying and selling. Its goal is to simplify how participants select, monitor and understand their staking allocations.</p></div>
        <div className="grid gap-x-12 md:grid-cols-2">
          {pillars.map(({ icon: Icon, title, text }, i) => (
            <article key={title} className="border-t py-7">
              <div className="mb-5 flex items-center justify-between"><Icon className="h-7 w-7 text-primary" /><span className="font-mono text-xs text-muted-foreground">0{i + 1}</span></div>
              <h3 className="mb-3 text-xl font-semibold">{title}</h3><p className="text-sm leading-relaxed text-muted-foreground">{text}</p>
            </article>
          ))}
        </div>
        <Button asChild variant="outline" className="mt-4"><Link to="/technology">Explore the architecture <ArrowUpRight className="h-4 w-4" /></Link></Button>
      </Section>

      <section className="border-y bg-surface">
        <Section>
          <div className="mb-10 max-w-2xl"><p className="eyebrow mb-4">Our team</p><h2 className="text-3xl font-semibold md:text-4xl">Our management.</h2><p className="mt-5 text-muted-foreground">Meet Bitkern Group’s published management team, bringing together leadership across infrastructure, technology and customer support.</p></div>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {teamManagement.map(({ name, role, portrait }) => (
              <article key={name} className="group overflow-hidden rounded-lg border bg-card">
                <div className="aspect-[4/5] overflow-hidden bg-muted"><img src={portrait} alt={name} loading="lazy" width={800} height={1000} className="h-full w-full object-cover object-top transition-transform duration-500 group-hover:scale-105 motion-reduce:transform-none" /></div>
                <div className="min-h-24 border-t px-5 py-4"><h3 className="text-base font-semibold">{name}</h3><p className="mt-1 text-sm text-muted-foreground">{role}</p></div>
              </article>
            ))}
          </div>
          <div className="mt-8"><Button asChild variant="outline"><a href="https://bitkern.com/en/about-bitkern" target="_blank" rel="noopener noreferrer">Bitkern Group company profile <ArrowUpRight className="h-4 w-4" /></a></Button></div>
        </Section>
      </section>

      <Section>
        <div className="grid gap-10 lg:grid-cols-[1fr_1.7fr] lg:gap-20">
          <div><p className="eyebrow mb-4">Since 2017</p><h2 className="text-3xl font-semibold md:text-4xl">Our company history.</h2><p className="mt-5 text-muted-foreground">From Austrian mining roots to an international digital infrastructure footprint. Explore the milestones in Bitkern Group’s journey.</p><div className="mt-7 flex items-center gap-4 font-mono text-sm text-cyan"><span>2017</span><span className="h-px w-16 bg-primary/40" /><span>2026</span></div></div>
          <ol className="relative border-l border-primary/30 pl-7 sm:pl-10">
            {history.map(({ year, title, text }, i) => (
              <li key={year} className={`relative ${i === history.length - 1 ? "" : "pb-10"}`}>
                <span aria-hidden="true" className="absolute -left-[34px] top-1 h-3 w-3 rounded-full border-2 border-primary bg-background sm:-left-[46px]" />
                <p className="mb-2 font-mono text-sm text-primary">{year}</p><h3 className="mb-3 text-xl font-semibold">{title}</h3><p className="text-sm leading-relaxed text-muted-foreground">{text}</p>
              </li>
            ))}
          </ol>
        </div>
      </Section>

      <Section>
        <div className="mb-10 max-w-2xl"><p className="eyebrow mb-4">The participant experience</p><h2 className="text-3xl font-semibold md:text-4xl">A clear view of your journey.</h2><p className="mt-5 text-muted-foreground">Four bot profiles—Nexus, Omnichain, Apex and Delta—provide distinct allocation ranges and terms. Nano users can follow their account, bot selections and recognition; Alpha leaders also have the tools to support their downlines.</p><p className="mt-4 text-muted-foreground">The ecosystem model distinguishes participants, network validators and the technical team. Reward allocations and subscription terms belong to each bot’s published plan, rather than a universal promise of income.</p></div>
        <PageLinks />
      </Section>
    </>
  );
}

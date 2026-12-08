import { Link } from "@tanstack/react-router";
import { Menu, X, Sun, Moon, LogOut, ArrowUpRight } from "lucide-react";
import icon from "@/assets/bitkern-icon.png";
import coreImage from "@/assets/hero-ai.jpg";
import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useAuthSession, useSignOut } from "@/lib/auth";
import { LanguageSelector } from "@/components/LanguageSelector";

function SessionActions() {
  const { session } = useAuthSession();
  const signOut = useSignOut();

  if (!session) {
    return (
      <>
        <Link to="/login" className="text-sm text-muted-foreground hover:text-foreground">Sign In</Link>
        <Link to="/register" search={{ ref: "" }} className="btn-pill !py-2 !px-4">Request access</Link>
      </>
    );
  }

  return (
    <>
      <Link to="/console" className="text-sm text-muted-foreground hover:text-foreground">My console</Link>
      <Button variant="outline" size="sm" className="!py-2" onClick={() => void signOut()}>
        <LogOut className="h-3.5 w-3.5" />Sign out
      </Button>
    </>
  );
}

export function ThemeToggle() {
  const [dark, setDark] = useState(true);
  useEffect(() => setDark(document.documentElement.classList.contains("dark")), []);
  const toggle = () => {
    const next = !dark;
    document.documentElement.classList.toggle("dark", next);
    localStorage.setItem("theme", next ? "dark" : "light");
    setDark(next);
  };
  return (
    <Button variant="outline" size="icon" onClick={toggle} aria-label="Switch theme" title={dark ? "Switch to light theme" : "Switch to dark theme"} className="text-muted-foreground hover:text-foreground">
      {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
    </Button>
  );
}

const nav = [
  { to: "/technology", label: "Technology" },
  { to: "/networks", label: "Networks" },
  { to: "/staking", label: "Staking" },
  { to: "/security", label: "Security" },
  { to: "/affiliate", label: "Affiliate Program" },
  { to: "/whitepaper", label: "Whitepaper" },
  { to: "/faq", label: "FAQ" },
] as const;

const whitepaperDocuments = [
  { code: "en", label: "English", native: "English", file: "/whitepapers/Bitkern_AI_Overview.pdf" },
  { code: "zh", label: "Chinese", native: "中文", file: "/whitepapers/Bitkern_AI_Chinese_Overview.pdf" },
  { code: "es", label: "Spanish", native: "Español", file: "/whitepapers/Bitkern_AI_Descripcion_General_ES.pdf" },
  { code: "ar", label: "Arabic", native: "العربية", file: "/whitepapers/Bitkern_AI_Whitepaper_AR.pdf" },
  { code: "bn", label: "Bengali", native: "বাংলা", file: "/whitepapers/Bitkern_AI_Whitepaper_BN.pdf" },
  { code: "de", label: "German", native: "Deutsch", file: "/whitepapers/Bitkern_AI_Whitepaper_DE.pdf" },
  { code: "fr", label: "French", native: "Français", file: "/whitepapers/Bitkern_AI_Whitepaper_FR.pdf" },
  { code: "hi", label: "Hindi", native: "हिन्दी", file: "/whitepapers/Bitkern_AI_Whitepaper_HI.pdf" },
  { code: "it", label: "Italian", native: "Italiano", file: "/whitepapers/Bitkern_AI_Whitepaper_IT.pdf" },
  { code: "pt", label: "Portuguese", native: "Português", file: "/whitepapers/Bitkern_AI_Whitepaper_PT.pdf" },
  { code: "ru", label: "Russian", native: "Русский", file: "/whitepapers/Bitkern_AI_Whitepaper_RU.pdf" },
  { code: "tr", label: "Turkish", native: "Türkçe", file: "/whitepapers/Bitkern_AI_Whitepaper_TR.pdf" },
  { code: "sw", label: "Swahili", native: "Kiswahili", file: "/whitepapers/Bitkern_AI_Whitepaper_SW.pdf" },
] as const;

export function WhitepaperLanguagePicker({ label = "Whitepaper", className = "" }: { label?: string; className?: string }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  const openDocument = (file: string) => {
    window.open(file, "_blank", "noopener,noreferrer");
    setOpen(false);
  };

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={className} aria-haspopup="dialog" aria-expanded={open}>
        {label}
      </button>
      {open && typeof document !== "undefined" && createPortal(
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center overflow-y-auto overscroll-contain bg-black/70 p-2 backdrop-blur-sm [padding-top:max(0.5rem,env(safe-area-inset-top))] [padding-bottom:max(0.5rem,env(safe-area-inset-bottom))] sm:p-4"
          onMouseDown={(event) => { if (event.target === event.currentTarget) setOpen(false); }}
        >
          <section role="dialog" aria-modal="true" aria-labelledby="whitepaper-picker-title" className="my-auto flex max-h-[calc(100dvh-1rem)] w-full max-w-md min-h-0 flex-col overflow-hidden rounded-2xl border border-primary/25 bg-background shadow-[0_28px_100px_rgba(0,0,0,0.55)]">
            <div className="shrink-0 border-b px-4 py-4 sm:px-6 sm:py-5">
              <p className="eyebrow mb-1.5 sm:mb-2">BITKERN AI / DOCUMENTATION</p>
              <h2 id="whitepaper-picker-title" className="text-xl font-semibold tracking-tight sm:text-2xl">Choose your language</h2>
              <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground sm:mt-2 sm:text-sm">Select a whitepaper to open the original PDF directly in a new browser tab.</p>
            </div>
            <div className="min-h-0 flex-1 space-y-2 overflow-y-auto overscroll-contain p-3 sm:p-4">
              {whitepaperDocuments.map((document) => (
                <button key={document.code} type="button" onClick={() => openDocument(document.file)} className="group flex min-h-12 w-full items-center justify-between rounded-xl border bg-card px-3 py-3 text-left transition-colors hover:border-primary/50 hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:px-4 sm:py-4">
                  <span>
                    <span className="block font-semibold">{document.native}</span>
                    <span className="mt-0.5 block text-xs text-muted-foreground">{document.label} · PDF document</span>
                  </span>
                  <ArrowUpRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-primary" />
                </button>
              ))}
            </div>
            <div className="flex shrink-0 justify-end border-t px-4 py-3 sm:px-5 sm:py-4">
              <button type="button" onClick={() => setOpen(false)} className="rounded-lg px-4 py-2 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground">Cancel</button>
            </div>
          </section>
        </div>,
        document.body
      )}
    </>
  );
}

export function Logo() {
  return (
    <Link to="/" className="flex items-center gap-2 font-semibold tracking-tight">
      <img src={icon} alt="Bitkern logo" width={111} height={125} className="h-7 w-auto" />
      <span className="text-lg">Bitkern<span className="ml-1 font-mono text-xs text-primary">AI</span></span>
    </Link>
  );
}

export function Header() {
  const [open, setOpen] = useState(false);
  return (
    <header className="sticky top-0 z-40 border-b bg-background/80 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-6">
        <Logo />
        <nav className="hidden items-center gap-6 lg:flex">
          {nav.map((n) => n.to === "/whitepaper" ? (
            <WhitepaperLanguagePicker key={n.to} label={n.label} className="text-sm text-muted-foreground transition-colors hover:text-foreground" />
          ) : (
            <Link key={n.to} to={n.to} className="text-sm text-muted-foreground transition-colors hover:text-foreground" activeProps={{ className: "text-foreground" }}>
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="hidden items-center gap-3 lg:flex">
          <LanguageSelector />
          <ThemeToggle />
          <SessionActions />
        </div>
        <div className="flex items-center gap-2 lg:hidden">
          <LanguageSelector />
          <ThemeToggle />
          <Button variant="ghost" size="icon" onClick={() => setOpen(!open)} aria-label="Toggle menu" aria-expanded={open}>{open ? <X /> : <Menu />}</Button>
        </div>
      </div>
      {open && (
        <div className="border-t px-6 py-4 lg:hidden">
          <div className="flex flex-col gap-3">
            {nav.map((n) => n.to === "/whitepaper" ? (
              <WhitepaperLanguagePicker key={n.to} label={n.label} className="text-left text-sm text-muted-foreground" />
            ) : (
              <Link key={n.to} to={n.to} onClick={() => setOpen(false)} className="text-sm text-muted-foreground">{n.label}</Link>
            ))}
            <SessionActions />
          </div>
        </div>
      )}
    </header>
  );
}

export function Footer() {
  const cols = [
    { title: "Platform", links: [["/technology", "Technology"], ["/networks", "Networks"], ["/staking", "Staking"], ["/staking/plans", "Plans"], ["/whitepaper", "Whitepaper"]] },
    { title: "Company", links: [["/about", "About"], ["/security", "Security"], ["/affiliate", "Affiliate"], ["/badges", "Badges"]] },
    { title: "Legal", links: [["/terms", "Terms"], ["/privacy", "Privacy"]] },
    { title: "Account", links: [["/login", "Login"], ["/register", "Request Invitation"], ["/faq", "Support & FAQ"]] },
  ] as const;
  return (
    <footer className="border-t bg-surface">
      <div className="mx-auto grid max-w-7xl gap-10 px-6 py-14 md:grid-cols-5">
        <div className="space-y-3">
          <Logo />
          <p className="text-sm text-muted-foreground">Proof of Stake infrastructure and staking management.</p>
        </div>
        {cols.map((c) => (
          <div key={c.title}>
            <p className="eyebrow mb-4">{c.title}</p>
            <ul className="space-y-2">
              {c.links.map(([to, label]) => (
                <li key={to}>{to === "/whitepaper" ? <WhitepaperLanguagePicker label={label} className="text-sm text-muted-foreground hover:text-foreground" /> : <Link to={to} className="text-sm text-muted-foreground hover:text-foreground">{label}</Link>}</li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t">
        <p className="mx-auto max-w-7xl px-6 py-6 text-xs leading-relaxed text-muted-foreground">
          © {new Date().getFullYear()} BITKERN AI. All rights reserved.
        </p>
      </div>
    </footer>
  );
}

export function PageHero({ eyebrow, title, intro }: { eyebrow: string; title: string; intro?: string }) {
  return (
    <section className="relative isolate overflow-hidden border-b bg-background">
      <img src={coreImage} alt="" width={1920} height={1088} className="absolute inset-0 -z-20 h-full w-full object-cover object-center opacity-15 dark:opacity-25" />
      <div className="absolute inset-0 -z-10 bg-gradient-to-r from-background via-background/90 to-background/40" />
      <div className="mx-auto max-w-7xl px-6 py-14 md:py-20">
        <div className="mb-5 flex items-center gap-3"><span className="h-px w-8 bg-primary" /><p className="eyebrow">Bitkern AI / {eyebrow}</p></div>
        <h1 className="max-w-3xl text-4xl font-semibold tracking-tight md:text-5xl">{title}</h1>
        {intro && <p className="mt-5 max-w-2xl text-lg text-muted-foreground">{intro}</p>}
      </div>
    </section>
  );
}

export function Section({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={cn("mx-auto max-w-7xl px-6 py-16 md:py-20", className)}>{children}</section>;
}

export function PageLinks() {
  return <div className="flex flex-wrap items-center gap-3 border-t pt-8"><Button asChild><Link to="/staking/plans">Explore plans</Link></Button><Button asChild variant="outline"><Link to="/faq">Questions & answers</Link></Button></div>;
}

export function StatusBadge({ label, tone = "warning" }: { label: string; tone?: "warning" | "success" | "muted" }) {
  const t = { warning: "border-warning/40 text-warning", success: "border-success/40 text-success", muted: "border-border text-muted-foreground" }[tone];
  return <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 font-mono text-[11px] uppercase tracking-wider ${t}`}>{label}</span>;
}

export function meta(title: string, description: string) {
  return {
    meta: [
      { title: `${title} — BITKERN AI` },
      { name: "description", content: description },
      { property: "og:title", content: `${title} — BITKERN AI` },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  };
}

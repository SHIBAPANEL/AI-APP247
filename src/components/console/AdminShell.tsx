import { BotAvatar } from "@/components/console/BotAvatar";
import { LanguageSelector } from "@/components/LanguageSelector";
import { Link } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";
import {
  LayoutDashboard,
  Users,
  Network,
  Wallet,
  Bot,
  Gift,
  Activity,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  ShieldCheck,
  ArrowLeft,
  FileCheck2,
  Layers,
  Award,
  Coins,
  ArrowUpFromLine,
  Menu,
  BookOpen,
} from "lucide-react";
import { Logo, ThemeToggle } from "@/components/site/SiteShell";
import { Button } from "@/components/ui/button";
import { useSignOut } from "@/lib/auth";
import { cn } from "@/lib/utils";
import { AppNotifications } from "./AppNotifications";
import { MobileAppMenu } from "./MobileAppMenu";

const adminLinks = [
  { to: "/admin", label: "Overview", short: "Home", icon: LayoutDashboard, exact: true },
  { to: "/admin/members", label: "Members", short: "Members", icon: Users },
  { to: "/admin/verification", label: "Verification & activation", short: "KYC", icon: FileCheck2 },
  { to: "/admin/deposits", label: "Deposit requests", short: "Deposits", icon: Wallet },
  { to: "/admin/withdrawals", label: "Withdrawal requests", short: "Withdrawals", icon: ArrowUpFromLine },
  { to: "/admin/leadership", label: "Leadership", short: "Teams", icon: Network },
  { to: "/admin/finance", label: "Funding & finance", short: "Finance", icon: Wallet },
  { to: "/admin/stakes", label: "Stakes & reward cycles", short: "Stakes", icon: Layers },
  { to: "/admin/rewards", label: "Rewards ledger", short: "Rewards", icon: Coins },
  { to: "/admin/recognition", label: "Badges & leaderboard", short: "Badges", icon: Award },
  { to: "/admin/deposit-settings", label: "Deposit accounts", short: "Wallets", icon: ShieldCheck },
  { to: "/admin/bots", label: "Bots", short: "Bots", icon: Bot },
  { to: "/admin/airdrops", label: "Airdrops", short: "Drops", icon: Gift },
  { to: "/admin/activity", label: "Activity", short: "Activity", icon: Activity },
  { to: "/whitepaper", label: "Whitepaper", short: "Whitepaper", icon: BookOpen },
] as const;

type Props = {
  name: string;
  username: string;
  children: ReactNode;
};

export function AdminShell({ name, username, children }: Props) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const signOut = useSignOut();

  return (
    <div className="flex min-h-screen w-full bg-background">
      {/* Desktop sidebar */}
      <aside
        className={cn(
          "sticky top-0 hidden h-screen shrink-0 flex-col border-r bg-surface/60 backdrop-blur transition-[width] duration-200 lg:flex",
          collapsed ? "w-[72px]" : "w-64",
        )}
      >
        <div
          className={cn("flex h-16 items-center border-b px-4", collapsed && "justify-center px-0")}
        >
          <span className={collapsed ? "hidden" : "block"}><Logo /></span>
          <ShieldCheck className={collapsed ? "block h-5 w-5 text-primary" : "hidden"} />
        </div>
        <nav className="min-h-0 flex-1 space-y-1 overflow-y-auto p-3" aria-label="Admin">
          <p className={cn("px-3 pb-2 pt-1 font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground", collapsed && "hidden")}>
            Operations center
          </p>
          {adminLinks.map((l) => (
            <SideLink key={l.to} {...l} collapsed={collapsed} />
          ))}
        </nav>
        <div className="space-y-1 border-t p-3">
          <Link
            to="/console"
            title="Member console"
            className={cn(
              "flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-muted-foreground hover:bg-muted/50 hover:text-foreground",
              collapsed && "justify-center px-0",
            )}
          >
            <ArrowLeft className="h-4 w-4 shrink-0" />
            <span className={collapsed ? "hidden" : "inline"}>Member console</span>
          </Link>
          <Button
            variant="ghost"
            type="button"
            onClick={() => setCollapsed(!collapsed)}
            className={cn(
              "flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-muted-foreground hover:bg-muted/50 hover:text-foreground",
              collapsed && "justify-center px-0",
            )}
            aria-label={collapsed ? "Expand menu" : "Collapse menu"}
          >
            <PanelLeftOpen className={collapsed ? "h-4 w-4" : "hidden"} />
            <PanelLeftClose className={collapsed ? "hidden" : "h-4 w-4"} />
            <span className={collapsed ? "hidden" : "inline"}>Collapse</span>
          </Button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* In-app header */}
        <header className="sticky top-0 z-30 grid h-16 grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b bg-background/80 px-4 backdrop-blur-xl sm:px-6 lg:flex">
          <div className="min-w-0 lg:hidden">
            <Logo />
          </div>
          <span className="hidden shrink-0 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 font-mono text-[11px] uppercase tracking-wider text-primary lg:inline-flex">
            Operations center
          </span>
          <div className="flex shrink-0 items-center gap-1 lg:hidden">
            <AppNotifications />
            <Button variant="ghost" size="icon" onClick={() => setMobileOpen(true)} aria-label="Open menu" aria-expanded={mobileOpen} title="Open menu"><Menu className="h-5 w-5" /></Button>
          </div>
          <div className="ml-auto hidden shrink-0 items-center gap-2 lg:flex">
            <LanguageSelector />
            <ThemeToggle />
            <span className="flex items-center gap-2 rounded-full border bg-surface/60 py-1 pl-1 pr-3">
              <BotAvatar seed={username || name} className="h-8 w-8 ring-1 ring-primary/30" />
              <span className="hidden text-left leading-tight sm:block">
                <span className="block text-sm font-medium">{name}</span>
                {username && (
                  <span className="block font-mono text-[11px] text-muted-foreground">
                    @{username}
                  </span>
                )}
              </span>
            </span>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => void signOut()}
              aria-label="Sign out"
              title="Sign out"
              className="text-muted-foreground"
            >
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-28 pt-6 sm:px-6 lg:pb-12 lg:pt-8">
          {children}
        </main>
      </div>

      {/* Mobile tab bar */}
      <nav
        aria-label="Admin"
        className="fixed inset-x-0 bottom-0 z-40 border-t bg-background/90 backdrop-blur-xl lg:hidden"
      >
        <div className="mx-auto grid max-w-lg grid-cols-5 px-1 pb-[max(env(safe-area-inset-bottom),0.5rem)] pt-2">
          {adminLinks.slice(0,4).map((l) => (
            <Link
              key={l.to}
              to={l.to}
              activeOptions={{ exact: l.to === "/admin" }}
              className="flex flex-col items-center gap-1 rounded-lg py-1.5 text-[10px] text-muted-foreground"
              activeProps={{ className: "!text-primary" }}
            >
              {({ isActive }) => (
                <>
                  <span
                    className={cn(
                      "grid h-8 w-10 place-items-center rounded-full transition-colors",
                      isActive && "bg-primary/15",
                    )}
                  >
                    <l.icon className="h-[18px] w-[18px]" />
                  </span>
                  {l.short}
                </>
              )}
            </Link>
          ))}
          <Button variant="ghost" onClick={() => setMobileOpen(true)} className="h-auto flex-col gap-1 py-1.5 text-[10px] text-muted-foreground"><span className="grid h-8 w-10 place-items-center"><Menu className="h-[18px] w-[18px]" /></span>More</Button>
        </div>
      </nav>
      <MobileAppMenu open={mobileOpen} onOpenChange={setMobileOpen} name={name} username={username} title="Operations center" links={[...adminLinks, { to: "/console", label: "My console", icon: ArrowLeft, exact: true }]} signOut={() => void signOut()} />
    </div>
  );
}

function SideLink({
  to,
  label,
  icon: Icon,
  collapsed,
  exact,
}: {
  to: string;
  label: string;
  icon: typeof LayoutDashboard;
  collapsed: boolean;
  exact?: boolean;
}) {
  return (
    <Link
      to={to}
      title={collapsed ? label : undefined}
      activeOptions={{ exact: !!exact }}
      className={cn(
        "group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-muted-foreground transition-colors hover:bg-muted/50 hover:text-foreground",
        collapsed && "justify-center px-0",
      )}
      activeProps={{
        className: "!bg-primary/10 !text-primary shadow-[inset_2px_0_0_var(--primary)]",
      }}
    >
      <Icon className="h-4 w-4 shrink-0" />
      <span className={collapsed ? "hidden" : "inline"}>{label}</span>
    </Link>
  );
}

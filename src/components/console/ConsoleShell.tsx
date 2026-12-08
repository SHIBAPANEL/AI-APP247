import { BotAvatar } from "@/components/console/BotAvatar";
import { LanguageSelector } from "@/components/LanguageSelector";
import { Link } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";
import {
  LayoutDashboard,
  Layers,
  Wallet,
  Users,
  Award,
  UserRound,
  ShieldCheck,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  Menu,
  Globe,
  Bot,
  Trophy,
  BookOpen,
} from "lucide-react";
import { Logo, ThemeToggle } from "@/components/site/SiteShell";
import { Button } from "@/components/ui/button";
import { useSignOut } from "@/lib/auth";
import { cn } from "@/lib/utils";
import { canBuildTeam } from "@/lib/recognition";
import type { ConsoleBadge, ConsoleRole } from "@/lib/console-types";
import { SidebarBadges } from "./SidebarBadges";
import { AccountSetup } from "./AccountSetup";
import { AppNotifications } from "./AppNotifications";
import { MobileAppMenu } from "./MobileAppMenu";

export const tierLabel = (roles: ConsoleRole[]) =>
  roles.includes("alpha") ? "Alpha Console" : "Nano Console";

const mainLinks = [
  { to: "/console", label: "Dashboard", short: "Home", icon: LayoutDashboard, exact: true },
  { to: "/console/bots", label: "Staking bots", short: "Bots", icon: Bot },
  { to: "/console/positions", label: "My stakes", short: "My stakes", icon: Layers },
  { to: "/console/funding", label: "Funding", short: "Funding", icon: Wallet },
  { to: "/console/referrals", label: "Team & referrals", short: "Team", icon: Users },
  { to: "/console/leaderboard", label: "Leaderboard", short: "Ranks", icon: Trophy },
  { to: "/console/badges", label: "Badges", short: "Badges", icon: Award },
  { to: "/console/profile", label: "Profile", short: "Profile", icon: UserRound },
  { to: "/console/kyc", label: "Identity verification", short: "KYC", icon: ShieldCheck },
  { to: "/whitepaper", label: "Whitepaper", short: "Whitepaper", icon: BookOpen },
] as const;

type Props = {
  name: string;
  username: string;
  roles: ConsoleRole[];
  isAdmin: boolean;
  badges: ConsoleBadge[];
  children: ReactNode;
};

export function ConsoleShell({ name, username, roles, isAdmin, badges, children }: Props) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const signOut = useSignOut();
  const tier = tierLabel(roles);
  const isAlpha = canBuildTeam(roles);
  const links = mainLinks.map((l) =>
    l.to === "/console/referrals" && !isAlpha
      ? { ...l, label: "My leadership", short: "Leader" }
      : l,
  );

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
          <span className={collapsed ? "block h-2.5 w-2.5 rounded-full bg-primary shadow-[0_0_12px_var(--primary)]" : "hidden"} />
        </div>
        <nav className="min-h-0 flex-1 space-y-1 overflow-y-auto p-3" aria-label="Console">
          <p className={cn("px-3 pb-2 pt-1 font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground", collapsed && "hidden")}>
            {tier}
          </p>
          {links.map((l) => (
            <SideLink key={l.to} {...l} collapsed={collapsed} />
          ))}
          {isAdmin && (
            <>
              <p className={cn("px-3 pb-2 pt-5 font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground", collapsed && "hidden")}>
                Operations
              </p>
              <SideLink
                to="/admin"
                label="Operations center"
                icon={ShieldCheck}
                collapsed={collapsed}
                exact
              />
            </>
          )}
        </nav>
        <SidebarBadges badges={badges} collapsed={collapsed} />
        <div className="space-y-1 border-t p-3">
          <Link
            to="/"
            title="Public site"
            className={cn(
              "flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-muted-foreground hover:bg-muted/50 hover:text-foreground",
              collapsed && "justify-center px-0",
            )}
          >
            <Globe className="h-4 w-4 shrink-0" />
            <span className={collapsed ? "hidden" : "inline"}>Public site</span>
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
            {tier}
          </span>
          <div className="flex shrink-0 items-center gap-1 lg:hidden">
            <AppNotifications />
            <Button variant="ghost" size="icon" onClick={() => setMobileOpen(true)} aria-label="Open menu" aria-expanded={mobileOpen} title="Open menu"><Menu className="h-5 w-5" /></Button>
          </div>
          <div className="ml-auto hidden shrink-0 items-center gap-2 lg:flex">
            <LanguageSelector />
            <AppNotifications />
            <ThemeToggle />
            <Link
              to="/console/profile"
              className="flex items-center gap-2 rounded-full border bg-surface/60 py-1 pl-1 pr-3 hover:border-primary/40"
            >
              <BotAvatar seed={username || name} className="h-8 w-8 ring-1 ring-primary/30" />
              <span className="hidden text-left leading-tight sm:block">
                <span className="block text-sm font-medium">{name}</span>
                {username && (
                  <span className="block font-mono text-[11px] text-muted-foreground">
                    @{username}
                  </span>
                )}
              </span>
            </Link>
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
          <AccountSetup />
          {children}
        </main>
      </div>

      {/* Mobile tab bar */}
      <nav
        aria-label="Console"
        className="fixed inset-x-0 bottom-0 z-40 border-t bg-background/90 backdrop-blur-xl lg:hidden"
      >
        <div className="mx-auto grid max-w-lg grid-cols-5 px-2 pb-[max(env(safe-area-inset-bottom),0.5rem)] pt-2">
          {links
            .filter((l) =>
              ["/console", "/console/bots", "/console/leaderboard", "/console/badges"].includes(
                l.to,
              ),
            )
            .concat(isAdmin ? [] : links.filter((l) => l.to === "/console/profile"))
            .map((l) => (
              <Link
                key={l.to}
                to={l.to}
                activeOptions={{ exact: l.to === "/console" }}
                className="flex flex-col items-center gap-1 rounded-lg py-1.5 text-[11px] text-muted-foreground"
                activeProps={{ className: "!text-primary" }}
              >
                {({ isActive }) => (
                  <>
                    <span
                      className={cn(
                        "grid h-8 w-12 place-items-center rounded-full transition-colors",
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
          {isAdmin && (
            <Link
              to="/admin"
              className="flex flex-col items-center gap-1 py-1.5 text-[11px] text-muted-foreground"
              activeProps={{ className: "text-primary" }}
            >
              <span className="grid h-8 w-12 place-items-center">
                <ShieldCheck className="h-[18px] w-[18px]" />
              </span>
              Admin
            </Link>
          )}
        </div>
      </nav>
      <MobileAppMenu open={mobileOpen} onOpenChange={setMobileOpen} name={name} username={username} title={tier} links={isAdmin ? [...links, { to: "/admin", label: "Operations center", icon: ShieldCheck, exact: true }] : links} signOut={() => void signOut()} />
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

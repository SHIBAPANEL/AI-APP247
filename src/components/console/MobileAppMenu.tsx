import { Link } from "@tanstack/react-router";
import { Globe, LogOut, type LucideIcon } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/site/SiteShell";
import { LanguageSelector } from "@/components/LanguageSelector";
import { LocalizedText } from "@/components/LanguageProvider";
import { BotAvatar } from "./BotAvatar";

type MenuLink = { to: string; label: string; icon: LucideIcon; exact?: boolean };
export function MobileAppMenu({ open, onOpenChange, name, username, title, links, signOut }: {
  open: boolean; onOpenChange: (open: boolean) => void; name: string; username: string;
  title: string; links: readonly MenuLink[]; signOut: () => void;
}) {
  return <Sheet open={open} onOpenChange={onOpenChange}>
    <SheetContent side="right" className="flex h-dvh w-[min(340px,90vw)] flex-col gap-0 p-0">
      <SheetHeader className="border-b px-5 pb-5 pt-6 text-left">
        <SheetTitle className="pr-8"><LocalizedText>{title}</LocalizedText></SheetTitle>
        <SheetDescription className="sr-only"><LocalizedText>Account navigation</LocalizedText></SheetDescription>
        <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 pt-4">
          <BotAvatar seed={username || name} className="h-11 w-11 shrink-0 ring-1 ring-primary/30" />
          <div className="min-w-0"><p className="truncate text-sm font-semibold text-foreground">{name}</p><p className="truncate text-xs text-muted-foreground">@{username}</p></div>
        </div>
      </SheetHeader>
      <nav aria-label="All app pages" className="min-h-0 flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {links.map(link => <Button key={link.to} asChild variant="ghost" className="h-auto min-h-11 w-full justify-start px-3 py-3 text-muted-foreground" onClick={() => onOpenChange(false)}>
          <Link to={link.to} activeOptions={{ exact: Boolean(link.exact) }} activeProps={{ className: "bg-primary/10 text-primary" }}><link.icon className="h-4 w-4 shrink-0" /><span className="min-w-0 whitespace-normal text-left leading-5"><LocalizedText>{link.label}</LocalizedText></span></Link>
        </Button>)}
      </nav>
      <div className="space-y-3 border-t bg-surface/50 px-5 pb-[max(env(safe-area-inset-bottom),1.25rem)] pt-4">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3"><span className="min-w-0 text-sm text-muted-foreground"><LocalizedText>Appearance</LocalizedText></span><ThemeToggle /></div>
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3"><span className="min-w-0 text-sm text-muted-foreground"><LocalizedText>Language</LocalizedText></span><LanguageSelector /></div>
        <div className="grid grid-cols-2 gap-2 pt-1">
          <Button asChild variant="ghost" size="sm" onClick={() => onOpenChange(false)}><Link to="/"><Globe className="h-4 w-4" /><LocalizedText>Public site</LocalizedText></Link></Button>
          <Button variant="ghost" size="sm" onClick={() => { onOpenChange(false); signOut(); }}><LogOut className="h-4 w-4" /><LocalizedText>Sign out</LocalizedText></Button>
        </div>
      </div>
    </SheetContent>
  </Sheet>;
}
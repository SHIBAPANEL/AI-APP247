import { useState } from "react";
import { ChevronRight, ChevronDown, Users, UserRound, Network, ChevronsDownUp, ChevronsUpDown } from "lucide-react";
import type { LeadershipMember } from "@/lib/leadership";
import { Button } from "@/components/ui/button";
import { Empty, StatusPill } from "./parts";
import { cn } from "@/lib/utils";
import "./generation-tree.css";

export function GenerationTree({ members, rootId, search = "" }: { members: LeadershipMember[]; rootId?: string | undefined; search?: string }) {
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const query = search.trim().toLowerCase();
  const root = rootId ? members.find(m => m.id === rootId) ?? { id: rootId, name: "You", username: "", role: "alpha" as const, leaderId: null, status: "active", activeStaker: false, joinedAt: "", rate: null } : undefined;
  const roots = root ? [root] : members.filter(m => !m.leaderId || !members.some(p => p.id === m.leaderId));
  const matches = (m: LeadershipMember, seen = new Set<string>()): boolean => {
    if (seen.has(m.id)) return false;
    seen.add(m.id);
    return `${m.name} ${m.username}`.toLowerCase().includes(query) || members.some(child => child.leaderId === m.id && matches(child, new Set(seen)));
  };
  const toggle = (id: string) => setCollapsed(prev => { const next = new Set(prev); if (next.has(id)) next.delete(id); else next.add(id); return next; });
  function branch(m: LeadershipMember, depth: number, path: Set<string>) {
    if (path.has(m.id) || (query && !matches(m))) return null;
    const next = new Set(path).add(m.id), children = members.filter(c => c.leaderId === m.id);
    const open = !!query || !collapsed.has(m.id);
    return <li key={m.id}>
      <div className={cn("network-person rounded-lg border bg-card p-3", m.role === "alpha" ? "border-primary/60" : "border-cyan/40", query && `${m.name} ${m.username}`.toLowerCase().includes(query) && "ring-2 ring-primary")}>
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
          <div className="flex min-w-0 items-center gap-2"><span className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-full", m.role === "alpha" ? "bg-primary/10 text-primary" : "bg-cyan/10 text-cyan")}>{m.role === "alpha" ? <Network className="h-4 w-4"/> : <UserRound className="h-4 w-4"/>}</span><span className="text-xs font-medium">{m.role === "alpha" ? "Alpha" : "Nano"}</span></div>
          <span className="font-mono text-[10px] text-muted-foreground">{depth === 0 ? "YOU" : `GEN ${depth}`}</span>
        </div>
        <p className="mt-3 truncate text-sm font-semibold" title={m.name}>{m.name}</p>
        <p className="truncate font-mono text-[10px] text-muted-foreground" title={m.username}>{m.username ? `@${m.username}` : "Team leader"}</p>
        <div className="mt-3 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2"><StatusPill value={m.status}/>{children.length > 0 && <Button size="icon" variant="ghost" className="h-7 w-7 shrink-0" disabled={Boolean(query)} aria-expanded={open} title={`${open ? "Collapse" : "Expand"} ${m.name}'s team (${children.length})`} aria-label={`${open ? "Collapse" : "Expand"} ${m.name}`} onClick={() => toggle(m.id)}>{open ? <ChevronDown/> : <ChevronRight/>}</Button>}</div>
        {children.length > 0 && <p className="mt-2 text-[10px] text-muted-foreground">{children.length} direct {children.length === 1 ? "member" : "members"}</p>}
        {m.activeStaker && <p className="mt-1 text-[10px] text-primary">Active staker</p>}
      </div>
      {open && children.length > 0 && <ul>{children.map(c => branch(c, depth + 1, next))}</ul>}
    </li>;
  }
  return roots.some(m => !query || matches(m)) ? <div className="min-w-0 space-y-3">
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
      <div className="flex min-w-0 gap-4 text-xs"><span className="flex items-center gap-1.5 text-primary"><Network className="h-3.5 w-3.5 shrink-0"/>Alpha</span><span className="flex items-center gap-1.5 text-cyan"><UserRound className="h-3.5 w-3.5 shrink-0"/>Nano</span></div>
      <div className="flex gap-1"><Button variant="outline" size="icon" title="Expand all teams" aria-label="Expand all teams" onClick={() => setCollapsed(new Set())}><ChevronsUpDown/></Button><Button variant="outline" size="icon" title="Collapse all teams" aria-label="Collapse all teams" disabled={Boolean(query)} onClick={() => setCollapsed(new Set(members.map(m => m.id)))}><ChevronsDownUp/></Button></div>
    </div>
    <div className="network-tree bg-grid rounded-lg border bg-surface/50" tabIndex={0} role="region" aria-label="Connected team tree"><div className="network-tree-stage"><ul className="network-roots">{roots.map(m => branch(m, rootId ? 0 : 1, new Set()))}</ul></div></div>
    {root && !members.some(m => m.leaderId === root.id) && <Empty>No downline members yet.</Empty>}
  </div> : <Empty><Users className="mx-auto mb-2 h-6 w-6"/>No users in this network view.</Empty>;
}
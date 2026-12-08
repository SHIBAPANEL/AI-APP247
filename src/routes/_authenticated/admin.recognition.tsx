import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState, type FormEvent } from "react";
import { Award, Trash2, Trophy } from "lucide-react";
import { toast } from "sonner";
import { adminOptions } from "@/lib/console";
import { catalogOptions } from "@/lib/platform";
import { saveAdminChanges, awardQualifiedRecruitBadge } from "@/lib/admin.functions";
import { recognitionCandidates } from "@/lib/admin-operations";
import { badgeKey, rankBoard } from "@/lib/recognition";
import { BadgeArt } from "@/components/console/BadgeArt";
import { ConsoleSection, Empty, shortDate } from "@/components/console/parts";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
export const Route = createFileRoute("/_authenticated/admin/recognition")({
 loader: async ({ context }) => { await Promise.all([context.queryClient.ensureQueryData(adminOptions),context.queryClient.ensureQueryData(catalogOptions)]); },
 head: () => ({ meta: [{ title: "Badges & leaderboard | Bitkern AI Operations" }, { name: "description", content: "Award verified achievements, revoke badges and inspect opt-in leaderboard membership." }, { property: "og:title", content: "Badges & leaderboard | Bitkern AI Operations" }, { property: "og:description", content: "Reviewed badge awards and consent-based community recognition." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }), component: Recognition,
});
function Recognition() {
 const { data } = useSuspenseQuery(adminOptions), { data: catalog } = useSuspenseQuery(catalogOptions);
 const client = useQueryClient(), save = useServerFn(saveAdminChanges), awardRecruit = useServerFn(awardQualifiedRecruitBadge);
 const [busy,setBusy] = useState(false), [revoke,setRevoke] = useState<AdminBadge | null>(null);
 const ranked = rankBoard(recognitionCandidates(data.members,data.badges).map(m => ({ id:m.id,username:m.username,name:m.name,tier:m.role,badges:m.badges })));
 async function change(kind: string,id: string,values: Record<string,unknown>) { if (busy) return; setBusy(true); try { const result = await save({data:{kind,id,values}}); if(result.ok) { toast.success(result.message); setRevoke(null); await Promise.all(["admin-console","member-console","recognition-board"].map(key => client.invalidateQueries({queryKey:[key]}))); } else toast.error(result.message); } catch {toast.error("The badge change could not be saved.");} finally {setBusy(false);} }
 async function award(e: FormEvent<HTMLFormElement>) {
  e.preventDefault();
  const form = new FormData(e.currentTarget), name = String(form.get("badge") ?? ""), id = String(form.get("member") ?? "");
  if (!id || !name || busy) return;
  const recruit = catalog.recruitBadges.find(b => b.name === name);
  if (!recruit) { void change("award",id,{name,key:badgeKey(name)}); return; }
  setBusy(true);
  try {
    const result = await awardRecruit({ data: { userId: id, badgeName: name } });
    if (result.ok) {
      toast.success(result.message);
      await Promise.all(["admin-console","member-console","recognition-board"].map(key => client.invalidateQueries({queryKey:[key]})));
    } else toast.error(result.message);
  } catch { toast.error("The recruit badge decision could not be confirmed. Refresh before retrying."); }
  finally { setBusy(false); }
}
 return <div className="space-y-9"><ConsoleSection title="Badges & leaderboard"><form onSubmit={award} className="grid items-end gap-4 border-y py-6 sm:grid-cols-[1fr_1fr_auto]"><label className="text-sm">Member<select required name="member" className="mt-2 h-11 w-full rounded-md border bg-background px-3 text-sm"><option value="">Choose member</option>{data.members.map(m => <option key={m.id} value={m.id}>{m.name} (@{m.username})</option>)}</select></label><label className="text-sm">Reviewed achievement<select required name="badge" className="mt-2 h-11 w-full rounded-md border bg-background px-3 text-sm"><option value="">Choose badge</option>{[...catalog.recruitBadges,...catalog.alphaBadges].map(b => <option key={b.name}>{b.name}</option>)}</select></label><Button disabled={busy}><Award className="h-4 w-4" />Award badge</Button></form></ConsoleSection><ConsoleSection title="Recruit badge qualification"><p className="mb-4 text-sm text-muted-foreground">Recruit tiers are checked against direct referrals who are active members and currently hold an active or locked staking position. A wider team-tree count does not qualify a recruit badge.</p><div className="overflow-x-auto border-y"><table className="w-full text-sm"><thead className="text-left text-xs text-muted-foreground"><tr><th className="px-3 py-3">Member</th><th className="px-3 py-3">Direct active stakers</th><th className="px-3 py-3">Next tier</th></tr></thead><tbody className="divide-y">{data.members.filter(m => m.role !== "admin").map(m => { const count = data.members.filter(d => d.leaderId === m.id && d.status === "active" && data.positions.some(p => p.memberId === d.id && ["active","locked"].includes(p.status))).length; const next = [...catalog.recruitBadges].sort((a,b)=>a.count-b.count).find(b=>count < b.count); return <tr key={m.id}><td className="px-3 py-3">{m.name}</td><td className="px-3 py-3 font-mono">{count}</td><td className="px-3 py-3">{next ? `${next.name} · ${next.count - count} to go` : "All recruit tiers reached"}</td></tr>; })}</tbody></table></div></ConsoleSection><ConsoleSection title="Awarded badges">{!data.badges.length ? <Empty>No reviewed badges awarded yet.</Empty> : <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{data.badges.map((b,i) => <article key={b.id} className="flex items-center gap-3 rounded-lg border bg-card p-4"><BadgeArt variant={i} className="h-20 w-20 shrink-0" /><div className="min-w-0 flex-1"><p className="text-sm font-semibold">{b.name}</p><p className="mt-1 text-xs text-muted-foreground">{data.members.find(m => m.id === b.userId)?.name}</p><p className="mt-2 text-xs text-muted-foreground">{shortDate(b.awardedAt)}</p></div><Button variant="ghost" size="icon" title="Revoke badge" aria-label={`Revoke ${b.name}`} disabled={busy} onClick={() => setRevoke(b)}><Trash2 className="h-4 w-4" /></Button></article>)}</div>}</ConsoleSection><ConsoleSection title="Leaderboard membership"><p className="text-sm text-muted-foreground">Members choose visibility in their profile. Awarding a reviewed badge adds opted-in members automatically; tied badge counts share rank.</p>{!ranked.length ? <Empty>No opted-in members with awarded badges.</Empty> : <ol className="divide-y border-y">{ranked.map(m => <li key={m.id} className="flex items-center gap-4 py-4"><Trophy className="h-5 w-5 text-primary" /><span className="w-10 font-mono text-primary">#{m.rank}</span><div className="min-w-0 flex-1"><p className="text-sm font-medium">{m.name}</p><p className="text-xs text-muted-foreground">@{m.username} · {m.tier}</p></div><span className="text-sm">{m.badges} badges</span></li>)}</ol>}</ConsoleSection><Dialog open={Boolean(revoke)} onOpenChange={open => {if(!open && !busy) setRevoke(null);}}><DialogContent><DialogHeader><DialogTitle>Revoke awarded badge?</DialogTitle><DialogDescription>This removes the award and updates the member’s leaderboard score.</DialogDescription></DialogHeader><p className="text-sm">{revoke?.name}</p><Button variant="destructive" disabled={busy} onClick={() => {if(revoke) void change("revoke-badge",revoke.id,{});}}>Revoke badge</Button></DialogContent></Dialog></div>;
}
type AdminBadge = {id:string;name:string};
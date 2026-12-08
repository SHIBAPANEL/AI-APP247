import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Search, Pencil, Ban, PauseCircle, PlayCircle, Wallet, Eye, Headset, Trash2 } from "lucide-react";
import { adminOptions } from "@/lib/console";
import {
  adjustMemberBalance,
  saveAdminChanges,
  setMemberRole,
  setMemberStatus,
  startMemberSupport,
  endMemberSupport,
  saveMemberSupportProfile,
  anonymizeMemberAccount,
} from "@/lib/admin.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  ConsoleSection,
  Empty,
  StatusPill,
  money,
  shortDate,
} from "@/components/console/parts";
import type { AdminMember, ConsoleRole } from "@/lib/console-types";

export const Route = createFileRoute("/_authenticated/admin/members")({
  head: () => ({
    meta: [
      { title: "Members | BITKERN AI Operations" },
      { name: "description", content: "Manage member accounts, roles, status and balances." },
      { property: "og:title", content: "Members | BITKERN AI Operations" },
      { property: "og:description", content: "Manage member accounts, roles, status and balances." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Members,
});

function Members() {
  const { data } = useSuspenseQuery(adminOptions);
  const queryClient = useQueryClient();
  const changeRole = useServerFn(setMemberRole);
  const changeStatus = useServerFn(setMemberStatus);
  const adjust = useServerFn(adjustMemberBalance);
  const startSupport = useServerFn(startMemberSupport);
  const endSupport = useServerFn(endMemberSupport);
  const saveSupportProfile = useServerFn(saveMemberSupportProfile);
  const deleteMember = useServerFn(anonymizeMemberAccount);
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState<AdminMember | null>(null);
  const [editing, setEditing] = useState<AdminMember | null>(null);
  const [supportSession, setSupportSession] = useState<{ id: string; expiresAt: string } | null>(null);

  async function run(action: Promise<{ ok?: boolean; changed?: boolean; message: string }>) {
    setBusy(true);
    try {
      const result = await action;
      if (result.ok || result.changed) {
        toast.success(result.message);
        await queryClient.invalidateQueries({ queryKey: ["admin-console"] });
        return true;
      }
      toast.error(result.message);
      return false;
    } catch {
      toast.error("We couldn't save that change.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function submitEdit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!editing) return;
    const v = Object.fromEntries(new FormData(e.currentTarget));
    const action = supportSession
      ? saveSupportProfile({ data: { sessionId: supportSession.id, userId: editing.id, name: String(v.name ?? ""), username: String(v.username ?? ""), network: String(v.network ?? "") } })
      : saveAdminChanges({ data: { kind: "member", id: editing.id, values: v } });
    if (await run(action)) setEditing(null);
  }

  async function submitAdjust(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!selected) return;
    if (supportSession) { toast.error("End support mode before using financial controls."); return; }
    const form = e.currentTarget;
    const v = new FormData(form);
    const ok = await run(
      adjust({
        data: {
          userId: selected.id,
          direction: String(v.get("direction") ?? "credit"),
          amount: Number(v.get("amount") ?? 0),
          asset: String(v.get("asset") ?? "USDT"),
          reason: String(v.get("reason") ?? ""),
        },
      }),
    );
    if (ok) form.reset();
  }

  const members = data.members.filter((m) =>
    `${m.name} ${m.username} ${m.email} ${m.phone} ${m.country} ${m.code}`.toLowerCase().includes(search.toLowerCase()),
  );

  const detail = selected
    ? {
        positions: data.positions.filter((p) => p.memberId === selected.id),
        deposits: data.deposits.filter((d) => d.memberId === selected.id),
        withdrawals: data.withdrawals.filter((w) => w.memberId === selected.id),
        commissions: data.commissions.filter((c) => c.memberId === selected.id),
        adjustments: data.adjustments.filter((a) => a.memberId === selected.id),
        badges: data.badges.filter((b) => b.userId === selected.id),
      }
    : null;

  return (
    <ConsoleSection
      title="Members"
      intro="Every account, its role, status and recorded balances. Select a member to see their console as they see it."
    >
      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
        <Input
          aria-label="Search members"
          placeholder="Search name, username, email, phone or code"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-9"
        />
      </div>

      {members.length === 0 ? (
        <Empty>No members match that search.</Empty>
      ) : (
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full text-sm">
            <thead className="bg-surface text-left text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-4 py-3">Member</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Phone</th>
                <th className="px-4 py-3">Country</th>
                <th className="px-4 py-3">Level</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Staked</th>
                <th className="px-4 py-3">Earned</th>
                <th className="px-4 py-3">Balance</th>
                <th className="px-4 py-3">Identity</th>
                <th className="px-4 py-3">Joined</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y">
              {members.map((m) => (
                <tr key={m.id}>
                  <td className="px-4 py-3">
                    <p className="font-medium">{m.name}</p>
                    <p className="font-mono text-xs text-muted-foreground">@{m.username}</p>
                  </td>
                  <td className="px-4 py-3 text-xs">
                    {m.email ? <a href={`mailto:${m.email}`} className="text-primary hover:underline">{m.email}</a> : <span className="text-muted-foreground">Not provided</span>}
                  </td>
                  <td className="px-4 py-3 text-xs">
                    {m.phone ? <a href={`tel:${m.phone}`} className="text-primary hover:underline">{m.phone}</a> : <span className="text-muted-foreground">Not provided</span>}
                  </td>
                  <td className="px-4 py-3 text-xs">{m.country || <span className="text-muted-foreground">Not provided</span>}</td>
                  <td className="px-4 py-3">
                    <select
                      aria-label={`Console level for ${m.name}`}
                      defaultValue={m.role}
                      disabled={busy || m.status === "deleted"}
                      onChange={(e) =>
                        void run(changeRole({ data: { userId: m.id, role: e.target.value as ConsoleRole } }))
                      }
                      className="rounded-md border bg-background px-2 py-1 text-sm capitalize"
                    >
                      <option value="nano">Nano</option>
                      <option value="alpha">Alpha</option>
                      <option value="admin">Admin</option>
                    </select>
                  </td>
                  <td className="px-4 py-3">
                    <StatusPill value={m.status} />
                  </td>
                  <td className="px-4 py-3">{money(m.staked)}</td>
                  <td className="px-4 py-3">{money(m.earned)}</td>
                  <td className="px-4 py-3 font-medium">{money(m.balance)}</td>
                  <td className="px-4 py-3">
                    <StatusPill value={m.kycStatus} />
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{shortDate(m.joinedAt)}</td>
                  <td className="px-4 py-3">
                    <Button size="sm" variant="outline" onClick={() => { setSupportSession(null); setSelected(m); }}>
                      <Eye />
                      Open
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Member detail: read-only view of their console plus admin actions */}
      <Dialog open={!!selected} onOpenChange={(open) => { if (!open) { if (supportSession) void endSupport({ data: { sessionId: supportSession.id } }); setSupportSession(null); setSelected(null); } }}>
        <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
          {selected && detail && (
            <div className="space-y-6">
              <DialogHeader>
                <DialogTitle className="flex flex-wrap items-center gap-3">
                  {selected.name}
                  <span className="font-mono text-xs text-muted-foreground">@{selected.username}</span>
                  <StatusPill value={selected.status} />
                </DialogTitle>
              </DialogHeader>

              {supportSession && (
                <section className="rounded-lg border border-emerald-500/40 bg-emerald-500/5 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div><p className="text-sm font-semibold text-emerald-500">SUPPORT MODE ACTIVE</p><p className="text-xs text-muted-foreground">You are assisting {selected.name}. Your admin identity remains active. Session expires {new Date(supportSession.expiresAt).toLocaleTimeString()}.</p></div>
                    <Button size="sm" variant="outline" disabled={busy} onClick={() => void endSupport({ data: { sessionId: supportSession.id } }).then(r => { if (r.ok) toast.success(r.message); else toast.error(r.message); setSupportSession(null); })}>End support</Button>
                  </div>
                </section>
              )}
              <section className="space-y-3 rounded-lg border p-4">
                <h3 className="text-sm font-semibold">Contact and account details</h3>
                <dl className="grid gap-x-6 gap-y-4 text-sm sm:grid-cols-2">
                  <div><dt className="text-xs text-muted-foreground">Email address</dt><dd className="mt-1 break-all">{selected.email || "Not provided"}</dd></div>
                  <div><dt className="text-xs text-muted-foreground">Phone number</dt><dd className="mt-1">{selected.phone || "Not provided"}</dd></div>
                  <div><dt className="text-xs text-muted-foreground">Country</dt><dd className="mt-1">{selected.country || "Not provided"}</dd></div>
                  <div><dt className="text-xs text-muted-foreground">Member ID</dt><dd className="mt-1 break-all font-mono text-xs">{selected.id}</dd></div>
                  <div><dt className="text-xs text-muted-foreground">Referral code</dt><dd className="mt-1 font-mono">{selected.code || "—"}</dd></div>
                  <div><dt className="text-xs text-muted-foreground">Preferred network</dt><dd className="mt-1">{selected.network || "Not set"}</dd></div>
                  <div><dt className="text-xs text-muted-foreground">Wallet address</dt><dd className="mt-1 break-all font-mono text-xs">{selected.walletAddress || "Not set"}</dd></div>
                  <div><dt className="text-xs text-muted-foreground">Account created</dt><dd className="mt-1">{shortDate(selected.joinedAt)}</dd></div>
                  <div><dt className="text-xs text-muted-foreground">Leaderboard visibility</dt><dd className="mt-1">{selected.leaderboardVisible ? "Visible" : "Hidden"}</dd></div>
                </dl>
              </section>

              {selected.role === "nano" && <div className="flex flex-wrap items-center justify-between gap-3 border-y py-3"><p className="text-sm">Alpha leader: <strong>{data.members.find(m => m.id === selected.leaderId)?.name ?? "Unassigned"}</strong></p><Button variant="outline" size="sm" asChild><Link to="/admin/leadership">Manage placement</Link></Button></div>}

              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-lg border p-4">
                  <p className="text-xs uppercase tracking-wide text-muted-foreground">Staked</p>
                  <p className="mt-1 text-lg font-semibold">{money(selected.staked)}</p>
                </div>
                <div className="rounded-lg border p-4">
                  <p className="text-xs uppercase tracking-wide text-muted-foreground">Earned</p>
                  <p className="mt-1 text-lg font-semibold">{money(selected.earned)}</p>
                </div>
                <div className="rounded-lg border p-4">
                  <p className="text-xs uppercase tracking-wide text-muted-foreground">Balance</p>
                  <p className="mt-1 text-lg font-semibold">{money(selected.balance)}</p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {!supportSession && selected.role !== "admin" && <Button size="sm" variant="outline" disabled={busy} onClick={() => {
                  const supportTab = window.open("about:blank", "_blank");
                  if (!supportTab) { toast.error("Allow pop-ups to open the member support tab."); return; }
                  setBusy(true);
                  void startSupport({ data: { userId: selected.id } }).then(r => {
                    if (r.ok && r.sessionId && r.expiresAt && r.tokenHash) {
                      setSupportSession({ id: r.sessionId, expiresAt: r.expiresAt });
                      const params = new URLSearchParams({ session_id: r.sessionId, expires_at: r.expiresAt, token_hash: r.tokenHash });
                      supportTab.location.href = `${window.location.origin}/support-access?${params.toString()}`;
                      toast.success(r.message);
                    } else { supportTab.close(); toast.error(r.message); }
                  }).catch((error: unknown) => {
                    supportTab.close();
                    console.error("[admin] Start member support request failed:", error);
                    const message = error instanceof Error ? error.message : "Unexpected server error.";
                    toast.error(message || "We couldn't start the member support session.");
                  })
                    .finally(() => setBusy(false));
                }}><Headset /> Start support session</Button>}
                <Button size="sm" variant="outline" disabled={busy} onClick={() => setEditing(selected)}>
                  <Pencil />
                  Edit profile
                </Button>
                {!supportSession && selected.status !== "suspended" && (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy}
                    onClick={() =>
                      void run(changeStatus({ data: { userId: selected.id, status: "suspended" } }))
                    }
                  >
                    <PauseCircle />
                    Suspend
                  </Button>
                )}
                {!supportSession && selected.status !== "deleted" && selected.status !== "banned" && (
                  <Button
                    size="sm"
                    variant="destructive"
                    disabled={busy}
                    onClick={() => {
                      if (window.confirm(`Ban ${selected.name}? They will not be able to sign in.`))
                        void run(changeStatus({ data: { userId: selected.id, status: "banned" } }));
                    }}
                  >
                    <Ban />
                    Ban
                  </Button>
                )}
                {selected.role !== "admin" && selected.status !== "banned" && selected.status !== "deleted" && (
                  <Button size="sm" variant="destructive" disabled={busy} onClick={() => {
                    const typed = window.prompt(`Permanently disable and anonymise this account. Type the username @${selected.username} to confirm:`);
                    if (typed === null) return;
                    const confirmation = typed.trim().replace(/^@/, "").toLowerCase();
                    if (confirmation !== selected.username.toLowerCase()) { toast.error("Username confirmation did not match."); return; }
                    setBusy(true);
                    void deleteMember({ data: { userId: selected.id, confirmation } }).then(r => {
                      if (r.ok) {
                        toast.success(r.message); setSelected(null); setSupportSession(null);
                        void queryClient.invalidateQueries({ queryKey: ["admin-console"] });
                      } else toast.error(r.message);
                    }).catch((error: unknown) => {
                      console.error("[admin] Delete member request failed:", error);
                      const message = error instanceof Error ? error.message : "Unexpected server error.";
                      toast.error(message || "The account could not be deleted. Please try again.");
                    })
                      .finally(() => setBusy(false));
                  }}><Trash2 /> Delete account</Button>
                )}
                {!supportSession && selected.status !== "active" && selected.status !== "deleted" && (
                  <Button
                    size="sm"
                    disabled={busy}
                    onClick={() =>
                      void run(changeStatus({ data: { userId: selected.id, status: "active" } }))
                    }
                  >
                    <PlayCircle />
                    Activate account
                  </Button>
                )}
              </div>

              <form onSubmit={submitAdjust} aria-disabled={Boolean(supportSession)} className={`grid gap-4 rounded-lg border p-4 sm:grid-cols-2 ${supportSession ? "opacity-50" : ""}`}>
                <h3 className="flex items-center gap-2 text-sm font-semibold sm:col-span-2">
                  <Wallet className="h-4 w-4" />
                  Fund or deduct
                </h3>
                <div className="space-y-2">
                  <Label htmlFor="direction">Direction</Label>
                  <select
                    id="direction"
                    name="direction"
                    className="h-10 w-full rounded-md border bg-background px-3 text-sm"
                  >
                    <option value="credit">Deposit (fund account)</option>
                    <option value="debit">Deduction</option>
                  </select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="adj-amount">Amount</Label>
                  <Input id="adj-amount" name="amount" type="number" min="0.01" step="0.01" required />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="adj-asset">Asset</Label>
                  <Input id="adj-asset" name="asset" defaultValue="USDT" maxLength={20} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="adj-reason">Reference</Label>
                  <Input id="adj-reason" name="reason" required minLength={3} maxLength={200} placeholder="e.g. Bank transfer ref" />
                </div>
                <div className="sm:col-span-2">
                  <Button disabled={busy || Boolean(supportSession)}>Submit</Button>
                  <p className="mt-2 text-xs text-muted-foreground">
                    Deposits are recorded as completed immediately and appear in the member's deposit history.
                  </p>
                </div>
              </form>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-lg border p-4">
                  <h3 className="mb-2 text-sm font-semibold">Positions ({detail.positions.length})</h3>
                  {detail.positions.length === 0 ? (
                    <p className="text-xs text-muted-foreground">No positions.</p>
                  ) : (
                    <ul className="space-y-1 text-xs">
                      {detail.positions.map((p) => (
                        <li key={p.id} className="flex justify-between gap-2">
                          <span>{p.planName}</span>
                          <span>{money(p.amount, p.asset)}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                <div className="rounded-lg border p-4">
                  <h3 className="mb-2 text-sm font-semibold">Badges ({detail.badges.length})</h3>
                  {detail.badges.length === 0 ? (
                    <p className="text-xs text-muted-foreground">No badges yet.</p>
                  ) : (
                    <ul className="space-y-1 text-xs">
                      {detail.badges.map((b) => (
                        <li key={b.id}>{b.name}</li>
                      ))}
                    </ul>
                  )}
                </div>
                <div className="rounded-lg border p-4">
                  <h3 className="mb-2 text-sm font-semibold">Funding ({detail.deposits.length + detail.withdrawals.length})</h3>
                  {detail.deposits.length + detail.withdrawals.length === 0 ? (
                    <p className="text-xs text-muted-foreground">No funding records.</p>
                  ) : (
                    <ul className="space-y-1 text-xs">
                      {detail.deposits.map((d) => (
                        <li key={d.id} className="flex justify-between gap-2">
                          <span>Deposit</span>
                          <span>{money(d.amount, d.asset)}</span>
                        </li>
                      ))}
                      {detail.withdrawals.map((w) => (
                        <li key={w.id} className="flex justify-between gap-2">
                          <span>Withdrawal</span>
                          <span>{money(w.amount, w.asset)}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                <div className="rounded-lg border p-4">
                  <h3 className="mb-2 text-sm font-semibold">
                    Earnings & adjustments ({detail.commissions.length + detail.adjustments.length})
                  </h3>
                  {detail.commissions.length + detail.adjustments.length === 0 ? (
                    <p className="text-xs text-muted-foreground">No earnings yet.</p>
                  ) : (
                    <ul className="space-y-1 text-xs">
                      {detail.commissions.map((c) => (
                        <li key={c.id} className="flex justify-between gap-2">
                          <span>Commission L{c.level}</span>
                          <span>{money(c.amount, c.asset)}</span>
                        </li>
                      ))}
                      {detail.adjustments.map((a) => (
                        <li key={a.id} className="flex justify-between gap-2">
                          <span className="capitalize">{a.direction} · {a.reason}</span>
                          <span>{money(a.amount, a.asset)}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Edit profile dialog */}
      <Dialog open={!!editing} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent>
          {editing && (
            <form onSubmit={submitEdit} className="space-y-4">
              <DialogHeader>
                <DialogTitle>Edit {editing.name}</DialogTitle>
              </DialogHeader>
              <div className="space-y-2">
                <Label htmlFor="edit-name">Full name</Label>
                <Input id="edit-name" name="name" defaultValue={editing.name} required maxLength={80} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-username">Username</Label>
                <Input id="edit-username" name="username" defaultValue={editing.username} required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-network">Preferred network</Label>
                <Input id="edit-network" name="network" defaultValue={editing.network} maxLength={60} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-wallet">Wallet address</Label>
                <Input id="edit-wallet" name="walletAddress" defaultValue={editing.walletAddress} maxLength={120} disabled={Boolean(supportSession)} />
              </div>
              {supportSession && <p className="text-xs text-muted-foreground">Support-mode edits are limited to name, username and preferred network. Login credentials, contact ownership, wallet, security and financial actions are restricted.</p>}
              {supportSession && <p className="text-xs text-muted-foreground">Support-mode edits are limited to name, username and preferred network. Login credentials, contact ownership, wallet, security and financial actions are restricted.</p>}
              <Button disabled={busy}>Save changes</Button>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </ConsoleSection>
  );
}

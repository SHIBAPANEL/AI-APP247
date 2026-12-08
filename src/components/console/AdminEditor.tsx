import { useState, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Settings2, Save, Award, Pencil, Check, X, Search, Trash2, FileCheck } from "lucide-react";
import { saveAdminChanges, reviewNomination, getIdentityDocument } from "@/lib/admin.functions";
import { useServerFn } from "@tanstack/react-start";
import type { AdminSnapshot, AdminMember } from "@/lib/console-types";
import type { Catalog } from "@/lib/configuration";
import { badgeKey } from "@/lib/recognition";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ConsoleSection, Empty, StatusPill, shortDate } from "./parts";

export function AdminEditor({ data, catalog }: { data: AdminSnapshot; catalog: Catalog }) {
  const getDocument = useServerFn(getIdentityDocument);
  const queryClient = useQueryClient();
  const [tab, setTab] = useState("nominations"),
    [search, setSearch] = useState(""),
    [busy, setBusy] = useState(false);
  const [member, setMember] = useState<AdminMember | null>(null);
  const [settings, setSettings] = useState(catalog);
  const [configTab, setConfigTab] = useState("bots");
  const [airdrop, setAirdrop] = useState<AdminSnapshot["airdrops"][number] | null>(null);
  async function run(action: Promise<{ ok: boolean; message: string }>) {
    setBusy(true);
    try {
      const result = await action;
      if (result.ok) {
        toast.success(result.message);
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: ["admin-console"] }),
          queryClient.invalidateQueries({ queryKey: ["member-console"] }),
          queryClient.invalidateQueries({ queryKey: ["public-catalog"] }),
          queryClient.invalidateQueries({ queryKey: ["recognition-board"] }),
        ]);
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
  const save = (kind: string, id: string | undefined, values: Record<string, unknown>) =>
    run(saveAdminChanges({ data: { kind, ...(id ? { id } : {}), values } }));
  async function openDocument(userId: string) {
    const tab = window.open("about:blank", "_blank");
    if (tab) tab.opener = null;
    try {
      const result = await getDocument({ data: { userId } });
      if (result.url && tab) tab.location.href = result.url;
      else { tab?.close(); toast.error(result.url ? "Allow popups to open the document." : result.message); }
    } catch { tab?.close(); toast.error("The identity document couldn't be opened."); }
  }
  async function submitMember(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!member) return;
    const v = Object.fromEntries(new FormData(e.currentTarget));
    if (await save("member", member.id, v)) setMember(null);
  }
  const members = data.members.filter((m) =>
    `${m.name} ${m.username}`.toLowerCase().includes(search.toLowerCase()),
  );
  return (
    <ConsoleSection title="Management workspace">
      <div className="flex flex-wrap gap-2 border-b pb-4">
        {[
          ["nominations", "Alpha nominations"],
          ["members", "Edit members"],
          ["badges", "Badge awards"],
          ["airdrops", "Edit airdrops"],
          ["settings", "App settings"],
          ["audit", "Activity log"],
        ].map(([v, l]) => (
          <Button
            key={v}
            variant={tab === v ? "secondary" : "ghost"}
            size="sm"
            onClick={() => setTab(v ?? "nominations")}
          >
            {l}
            {v === "nominations" && data.nominations.some((n) => n.status === "pending") && (
              <span className="text-primary">
                {data.nominations.filter((n) => n.status === "pending").length}
              </span>
            )}
          </Button>
        ))}
      </div>
      {tab === "nominations" && (
        <div className="space-y-4">
          {data.nominations.length === 0 ? (
            <Empty>No Alpha nominations to review.</Empty>
          ) : (
            data.nominations.map((n) => (
              <article key={n.id} className="rounded-lg border p-5">
                <div className="flex flex-wrap justify-between gap-3">
                  <div>
                    <h3 className="font-medium">
                      {data.members.find((m) => m.id === n.nomineeId)?.name ?? "Nano user"}
                    </h3>
                    <p className="text-xs text-muted-foreground">
                      Nominated by{" "}
                      {data.members.find((m) => m.id === n.nominatedBy)?.name ?? "Alpha leader"} ·{" "}
                      {shortDate(n.createdAt)}
                    </p>
                  </div>
                  <StatusPill value={n.status} />
                </div>
                <p className="my-4 text-sm">{n.reason}</p>
                {n.status === "pending" ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const form = e.currentTarget;
                      const note = String(new FormData(form).get("note") ?? "");
                      void run(reviewNomination({ data: { id: n.id, approve: true, note } }));
                    }}
                    className="space-y-3"
                  >
                    <Label htmlFor={`note-${n.id}`}>Review note</Label>
                    <Textarea id={`note-${n.id}`} name="note" maxLength={1000} />
                    <div className="flex gap-2">
                      <Button disabled={busy}>
                        <Check />
                        Approve Alpha
                      </Button>
                      <Button
                        disabled={busy}
                        variant="outline"
                        type="button"
                        onClick={(e) => {
                          const form = e.currentTarget.closest("form");
                          const note = form ? String(new FormData(form).get("note") ?? "") : "";
                          void run(reviewNomination({ data: { id: n.id, approve: false, note } }));
                        }}
                      >
                        <X />
                        Decline
                      </Button>
                    </div>
                  </form>
                ) : (
                  <p className="text-xs text-muted-foreground">{n.reviewNote}</p>
                )}
              </article>
            ))
          )}
        </div>
      )}
      {tab === "members" && (
        <>
          <div className="relative max-w-sm">
            <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
            <Input
              aria-label="Search members"
              placeholder="Search name or username"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
          <ul className="divide-y">
            {members.map((m) => (
              <li key={m.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
                <div>
                  <p className="font-medium">{m.name}</p>
                  <p className="font-mono text-xs text-muted-foreground">@{m.username}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" variant="outline" onClick={() => setMember(m)}>
                    <Pencil />
                    Edit profile
                  </Button>
                  <Button asChild size="sm" variant="outline"><Link to="/admin/verification">Review identity</Link></Button>
                  <Button size="sm" variant="outline" onClick={() => void openDocument(m.id)}><FileCheck /> View identity document</Button>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
      {tab === "badges" && (
        <>
          <form
            className="grid max-w-2xl gap-4 sm:grid-cols-2"
            onSubmit={(e) => {
              e.preventDefault();
              const v = new FormData(e.currentTarget),
                name = String(v.get("badge") ?? "");
              void save("award", String(v.get("user") ?? ""), { name, key: badgeKey(name) });
            }}
          >
            <div className="space-y-2">
              <Label htmlFor="award-user">User</Label>
              <select
                required
                id="award-user"
                name="user"
                className="h-10 w-full rounded-md border bg-background px-3"
              >
                <option value="">Select a user</option>
                {data.members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} (@{m.username})
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="award-badge">Verified achievement</Label>
              <select
                required
                id="award-badge"
                name="badge"
                className="h-10 w-full rounded-md border bg-background px-3"
              >
                <option value="">Select a badge</option>
                {[...catalog.recruitBadges, ...catalog.alphaBadges].map((b) => (
                  <option key={b.name}>{b.name}</option>
                ))}
              </select>
            </div>
            <Button disabled={busy} className="justify-self-start">
              <Award />
              Award badge
            </Button>
          </form>
          <ul className="divide-y">
            {data.badges.map((b) => (
              <li
                key={b.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
              >
                <span>
                  {b.name} · {data.members.find((m) => m.id === b.userId)?.name}
                </span>
                <Button
                  title="Revoke badge"
                  aria-label={`Revoke ${b.name}`}
                  size="icon"
                  variant="ghost"
                  disabled={busy}
                  onClick={() => {
                    if (window.confirm("Revoke this awarded badge?"))
                      void save("revoke-badge", b.id, {});
                  }}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </li>
            ))}
          </ul>
        </>
      )}
      {tab === "airdrops" && (
        <ul className="divide-y">
          {data.airdrops.length === 0 ? (
            <Empty>No airdrops saved.</Empty>
          ) : (
            data.airdrops.map((a) => (
              <li key={a.id} className="flex items-center justify-between gap-4 py-3">
                <span>{a.title}</span>
                <Button size="sm" variant="outline" onClick={() => setAirdrop(a)}>
                  <Pencil />
                  Edit
                </Button>
              </li>
            ))
          )}
        </ul>
      )}
      {tab === "settings" && (
        <div className="space-y-6">
          <div className="flex flex-wrap gap-2">
            {[
              ["bots", "Staking bots"],
              ["networks", "Networks"],
              ["faqs", "FAQ & support"],
              ["badges", "Badge criteria"],
            ].map(([v, l]) => (
              <Button
                variant={configTab === v ? "secondary" : "ghost"}
                size="sm"
                key={v}
                onClick={() => setConfigTab(v ?? "bots")}
              >
                {l}
              </Button>
            ))}
          </div>
          {configTab === "bots" &&
            settings.plans.map((p, i) => (
              <fieldset key={p.slug} className="grid gap-4 border-b pb-6 sm:grid-cols-2">
                <legend className="mb-4 font-semibold">{p.name}</legend>
                {(
                  [
                    "name",
                    "description",
                    "min",
                    "max",
                    "lockDays",
                    "monthlyFee",
                    "asset",
                    "network",
                  ] as const
                ).map((key) => (
                  <div key={key} className="space-y-2">
                    <Label htmlFor={`plan-${i}-${key}`}>
                      {
                        {
                          min: "Minimum allocation",
                          max: "Maximum allocation",
                          lockDays: "Principal term (days)",
                          monthlyFee: "Monthly subscription",
                          name: "Bot name",
                          description: "Description",
                          asset: "Assets",
                          network: "Network",
                        }[key]
                      }
                    </Label>
                    <Input
                      id={`plan-${i}-${key}`}
                      type={typeof p[key] === "number" ? "number" : "text"}
                      value={p[key]}
                      onChange={(e) =>
                        setSettings((s) => ({
                          ...s,
                          plans: s.plans.map((plan, n) =>
                            n === i
                              ? {
                                  ...plan,
                                  [key]:
                                    typeof p[key] === "number"
                                      ? Number(e.target.value)
                                      : e.target.value,
                                }
                              : plan,
                          ),
                        }))
                      }
                    />
                  </div>
                ))}
                <div className="space-y-2">
                  <Label htmlFor={`status-${i}`}>Plan status</Label>
                  <select
                    id={`status-${i}`}
                    className="h-10 w-full rounded-md border bg-background px-3"
                    value={p.status}
                    onChange={(e) =>
                      setSettings((s) => ({
                        ...s,
                        plans: s.plans.map((plan, n) =>
                          n === i ? { ...plan, status: e.target.value as typeof p.status } : plan,
                        ),
                      }))
                    }
                  >
                    {["Draft", "Under Review", "Active", "Suspended", "Archived"].map((v) => (
                      <option key={v}>{v}</option>
                    ))}
                  </select>
                </div>
              </fieldset>
            ))}
          {configTab === "networks" &&
            settings.networks.map((n, i) => (
              <fieldset key={n.id} className="grid gap-3 border-b pb-5 sm:grid-cols-2">
                <legend className="mb-3 font-medium">{n.name}</legend>
                {(Object.keys(n) as (keyof typeof n)[]).map((key) => (
                  <div key={key} className="space-y-2">
                    <Label htmlFor={`net-${i}-${key}`} className="capitalize">
                      {key}
                    </Label>
                    <Input
                      id={`net-${i}-${key}`}
                      value={n[key]}
                      onChange={(e) =>
                        setSettings((s) => ({
                          ...s,
                          networks: s.networks.map((net, j) =>
                            j === i ? { ...net, [key]: e.target.value } : net,
                          ),
                        }))
                      }
                    />
                  </div>
                ))}
              </fieldset>
            ))}
          {configTab === "faqs" &&
            settings.faqs.map((f, i) => (
              <div key={i} className="space-y-3 border-b pb-5">
                <Label htmlFor={`q-${i}`}>Question {i + 1}</Label>
                <Input
                  id={`q-${i}`}
                  value={f.q}
                  onChange={(e) =>
                    setSettings((s) => ({
                      ...s,
                      faqs: s.faqs.map((faq, j) => (j === i ? { ...faq, q: e.target.value } : faq)),
                    }))
                  }
                />
                <Label htmlFor={`a-${i}`}>Answer</Label>
                <Textarea
                  id={`a-${i}`}
                  value={f.a}
                  onChange={(e) =>
                    setSettings((s) => ({
                      ...s,
                      faqs: s.faqs.map((faq, j) => (j === i ? { ...faq, a: e.target.value } : faq)),
                    }))
                  }
                />
              </div>
            ))}
          {configTab === "badges" && (
            <>
              {settings.recruitBadges.map((b, i) => (
                <div key={i} className="grid gap-3 sm:grid-cols-2">
                  <Input
                    aria-label={`Recruit badge ${i + 1} name`}
                    value={b.name}
                    onChange={(e) =>
                      setSettings((s) => ({
                        ...s,
                        recruitBadges: s.recruitBadges.map((x, j) =>
                          j === i ? { ...x, name: e.target.value } : x,
                        ),
                      }))
                    }
                  />
                  <Input
                    aria-label={`${b.name} active stakers`}
                    type="number"
                    min={1}
                    value={b.count}
                    onChange={(e) =>
                      setSettings((s) => ({
                        ...s,
                        recruitBadges: s.recruitBadges.map((x, j) =>
                          j === i ? { ...x, count: Number(e.target.value) } : x,
                        ),
                      }))
                    }
                  />
                </div>
              ))}
              {settings.alphaBadges.map((b, i) => (
                <div key={i} className="space-y-3 border-t pt-4">
                  <Input
                    aria-label={`Alpha honour ${i + 1} name`}
                    value={b.name}
                    onChange={(e) =>
                      setSettings((s) => ({
                        ...s,
                        alphaBadges: s.alphaBadges.map((x, j) =>
                          j === i ? { ...x, name: e.target.value } : x,
                        ),
                      }))
                    }
                  />
                  <Textarea
                    aria-label={`${b.name} criteria`}
                    value={b.criteria}
                    onChange={(e) =>
                      setSettings((s) => ({
                        ...s,
                        alphaBadges: s.alphaBadges.map((x, j) =>
                          j === i ? { ...x, criteria: e.target.value } : x,
                        ),
                      }))
                    }
                  />
                </div>
              ))}
            </>
          )}
          <div className="flex flex-wrap items-center gap-4 border-t pt-5">
            <Button disabled={busy} onClick={() => void save("catalog", undefined, settings)}>
              <Save />
              Save app settings
            </Button>
            <p className="text-xs text-muted-foreground">
              These changes do not enable deposits, staking or payouts.
            </p>
          </div>
        </div>
      )}
      {tab === "audit" && (
        <ul className="divide-y">
          {data.audit.length === 0 ? (
            <Empty>No administrative changes recorded.</Empty>
          ) : (
            data.audit.map((a) => (
              <li key={a.id} className="flex flex-wrap justify-between gap-3 py-3 text-sm">
                <span className="capitalize">{a.action.replaceAll("_", " ")}</span>
                <span className="text-xs text-muted-foreground">{shortDate(a.createdAt)}</span>
              </li>
            ))
          )}
        </ul>
      )}
      <Dialog
        open={Boolean(member)}
        onOpenChange={(v) => {
          if (!v) setMember(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit user profile</DialogTitle>
          </DialogHeader>
          {member && (
            <form key={member.id} onSubmit={submitMember} className="space-y-4">
              {[
                ["name", "Full name", member.name],
                ["username", "Username", member.username],
                ["network", "Preferred network", member.network],
                ["walletAddress", "Wallet address", member.walletAddress],
              ].map(([key, label, value]) => (
                <div key={key} className="space-y-2">
                  <Label htmlFor={`edit-${key}`}>{label}</Label>
                  <Input id={`edit-${key}`} name={key} defaultValue={value} />
                </div>
              ))}
              <Button disabled={busy}>
                <Save />
                Save profile
              </Button>
            </form>
          )}
        </DialogContent>
      </Dialog>
      <Dialog
        open={Boolean(airdrop)}
        onOpenChange={(v) => {
          if (!v) setAirdrop(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit airdrop</DialogTitle>
          </DialogHeader>
          {airdrop && (
            <form
              key={airdrop.id}
              className="space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                const v = Object.fromEntries(new FormData(e.currentTarget));
                void save("airdrop", airdrop.id, { ...v, amount: Number(v["amount"]) }).then(
                  (ok) => {
                    if (ok) setAirdrop(null);
                  },
                );
              }}
            >
              {[
                ["title", airdrop.title],
                ["description", airdrop.description],
                ["asset", airdrop.asset],
                ["amount", String(airdrop.amount)],
              ].map(([key, value]) => (
                <div className="space-y-2" key={key}>
                  <Label htmlFor={`drop-${key}`} className="capitalize">
                    {key}
                  </Label>
                  <Input id={`drop-${key}`} name={key} defaultValue={value} />
                </div>
              ))}
              <Label htmlFor="drop-status">Status</Label>
              <select
                id="drop-status"
                name="status"
                defaultValue={airdrop.status}
                className="h-10 w-full rounded-md border bg-background px-3"
              >
                {["draft", "live", "closed"].map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
              <Button disabled={busy}>
                <Settings2 />
                Save airdrop
              </Button>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </ConsoleSection>
  );
}

import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Bot, CheckCircle2, CircleOff, Plus, Save, Trash2 } from "lucide-react";
import { catalogOptions } from "@/lib/platform";
import { saveAdminChanges } from "@/lib/admin.functions";
import type { Catalog } from "@/lib/configuration";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { ConsoleSection, Note } from "@/components/console/parts";
import { useServerFn } from "@tanstack/react-start";
import { configureBot, stakingOptions } from "@/lib/staking.functions";
import { planDailyRate } from "@/lib/roi";
import { botTrialDays } from "@/lib/bot-trial";

export const Route = createFileRoute("/_authenticated/admin/bots")({
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(catalogOptions),
      context.queryClient.ensureQueryData(stakingOptions),
    ]),
  head: () => ({
    meta: [
      { title: "Bots | BITKERN AI Operations" },
      { name: "description", content: "Create, price and switch on staking bots end to end." },
      { property: "og:title", content: "Bots | BITKERN AI Operations" },
      { property: "og:description", content: "Create, price and switch on staking bots end to end." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Bots,
});

type Plan = Catalog["plans"][number];
type Row = Plan & { rate: number };

const blankPlan = (slug: string): Plan => ({
  slug,
  name: "New bot",
  description: "Describe what this bot does.",
  min: 10,
  max: 1000,
  lockDays: 30,
  monthlyFee: 0,
  asset: "USDT",
  network: "",
  risk: "Moderate",
  status: "Draft",
});

const slugify = (name: string) =>
  name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "bot";

function Bots() {
  const configure = useServerFn(configureBot);
  const { data: staking } = useSuspenseQuery(stakingOptions);
  const { data: catalog } = useSuspenseQuery(catalogOptions);
  const queryClient = useQueryClient();
  const live = (slug: string) => staking.plans.find((t) => t.slug === slug);
  const [rows, setRows] = useState<Row[]>(() =>
    catalog.plans.map((p) => ({ ...p, rate: Number(((live(p.slug)?.rate ?? planDailyRate(p)) * 100).toFixed(2)) })),
  );
  const [busy, setBusy] = useState(false);

  const update = (i: number, patch: Partial<Row>) =>
    setRows((s) => s.map((p, n) => (n === i ? { ...p, ...patch } : p)));

  function addBot() {
    const base = slugify(`bot-${rows.length + 1}`);
    let slug = base;
    let n = 2;
    while (rows.some((p) => p.slug === slug)) slug = `${base}-${n++}`;
    setRows((s) => [...s, { ...blankPlan(slug), rate: 1 }]);
  }

  function problem(p: Row) {
    if (!p.name.trim()) return "needs a name";
    if (!(p.min > 0)) return "minimum must be above 0";
    if (p.max < p.min) return "maximum must be at least the minimum";
    if (!(p.lockDays >= 1)) return "term must be at least 1 day";
    if (!(p.rate > 0 && p.rate <= 10)) return "daily ROI must be between 0.01% and 10%";
    return null;
  }

  async function save() {
    const bad = rows.map((p) => [p, problem(p)] as const).find(([, e]) => e);
    if (bad) {
      toast.error(`${bad[0].name}: ${bad[1]}.`);
      return;
    }
    setBusy(true);
    try {
      const plans: Plan[] = rows.map(({ rate: _r, ...p }) => p);
      const saved = await saveAdminChanges({ data: { kind: "catalog", values: { ...catalog, plans } } });
      if (!saved.ok) {
        toast.error(saved.message);
        return;
      }
      const results = await Promise.all(
        rows.map((p) =>
          configure({
            data: {
              slug: p.slug, name: p.name, min: p.min, max: p.max, days: p.lockDays, fee: p.monthlyFee,
              rate: p.rate / 100, trial: botTrialDays(p), enabled: p.status === "Active",
            },
          }).then((r) => ({ p, r })),
        ),
      );
      const failed = results.filter(({ r }) => !r.ok);
      if (failed.length) toast.error(`Couldn't switch on: ${failed.map(({ p }) => p.name).join(", ")}.`);
      else toast.success("Bots saved and synced with staking.");
      await Promise.all(
        ["public-catalog", "admin-console", "staking-workspace"].map((k) => queryClient.invalidateQueries({ queryKey: [k] })),
      );
    } catch {
      toast.error("We couldn't save the bots.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <ConsoleSection
      title="Staking bots"
      intro="Everything members see and stake against is controlled here. Set a bot to Active and save to open staking for it."
    >
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="outline" onClick={addBot}><Plus />Add bot</Button>
        <Button disabled={busy} onClick={() => void save()}><Save />{busy ? "Saving…" : "Save & sync all bots"}</Button>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        {rows.map((p, i) => {
          const term = live(p.slug);
          const on = Boolean(term?.enabled);
          return (
            <section key={p.slug} className="rounded-xl border bg-card p-5 shadow-sm">
              <header className="mb-4 flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="grid size-10 place-items-center rounded-lg bg-primary/10 text-primary"><Bot className="size-5" /></span>
                  <div>
                    <h3 className="font-semibold">{p.name}</h3>
                    <p className="font-mono text-xs text-muted-foreground">{p.slug} · {botTrialDays(p)}-day trial</p>
                  </div>
                </div>
                <Badge variant={on ? "default" : "secondary"} className="gap-1">
                  {on ? <CheckCircle2 className="size-3" /> : <CircleOff className="size-3" />}
                  {on ? "Live for staking" : term ? "Switched off" : "Not synced"}
                </Badge>
              </header>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor={`name-${i}`}>Bot name</Label>
                  <Input id={`name-${i}`} value={p.name} onChange={(e) => update(i, { name: e.target.value })} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor={`status-${i}`}>Status</Label>
                  <select id={`status-${i}`} className="h-10 w-full rounded-md border bg-background px-3 text-sm" value={p.status}
                    onChange={(e) => update(i, { status: e.target.value as Plan["status"] })}>
                    {["Draft", "Under Review", "Active", "Suspended", "Archived"].map((v) => <option key={v}>{v}</option>)}
                  </select>
                </div>
                <div className="space-y-2 sm:col-span-2">
                  <Label htmlFor={`desc-${i}`}>Description</Label>
                  <Textarea id={`desc-${i}`} rows={2} value={p.description} onChange={(e) => update(i, { description: e.target.value })} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor={`rate-${i}`}>Daily ROI (%)</Label>
                  <Input id={`rate-${i}`} type="number" min={0.01} max={10} step={0.01} value={p.rate} onChange={(e) => update(i, { rate: Number(e.target.value) })} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor={`fee-${i}`}>Monthly subscription (USDT)</Label>
                  <Input id={`fee-${i}`} type="number" min={0} value={p.monthlyFee} onChange={(e) => update(i, { monthlyFee: Number(e.target.value) })} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor={`min-${i}`}>Minimum stake</Label>
                  <Input id={`min-${i}`} type="number" min={0} value={p.min} onChange={(e) => update(i, { min: Number(e.target.value) })} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor={`max-${i}`}>Maximum stake</Label>
                  <Input id={`max-${i}`} type="number" min={0} value={p.max} onChange={(e) => update(i, { max: Number(e.target.value) })} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor={`lock-${i}`}>Principal term (days)</Label>
                  <Input id={`lock-${i}`} type="number" min={1} value={p.lockDays} onChange={(e) => update(i, { lockDays: Number(e.target.value) })} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor={`asset-${i}`}>Assets</Label>
                  <Input id={`asset-${i}`} value={p.asset} onChange={(e) => update(i, { asset: e.target.value })} />
                </div>
              </div>

              <footer className="mt-4 flex justify-end">
                <Button type="button" variant="ghost" size="sm" className="text-destructive"
                  onClick={() => { if (window.confirm(`Remove ${p.name} from the catalog?`)) setRows((s) => s.filter((_, n) => n !== i)); }}>
                  <Trash2 />Remove
                </Button>
              </footer>
            </section>
          );
        })}
      </div>

      <Note>
        Existing stakes keep the terms they started with. Removing a bot hides it from members but keeps it switched on in staking until you set it to Suspended and save first. Rewards are paid from the company reserve on the Stakes page.
      </Note>
    </ConsoleSection>
  );
}

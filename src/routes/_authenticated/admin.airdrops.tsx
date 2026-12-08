import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Pencil } from "lucide-react";
import { adminOptions } from "@/lib/console";
import { createAirdrop, saveAdminChanges } from "@/lib/admin.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ConsoleSection, Empty, StatusPill, money } from "@/components/console/parts";
import type { AdminSnapshot } from "@/lib/console-types";

export const Route = createFileRoute("/_authenticated/admin/airdrops")({
  head: () => ({
    meta: [
      { title: "Airdrops | BITKERN AI Operations" },
      { name: "description", content: "Create and manage member airdrops." },
      { property: "og:title", content: "Airdrops | BITKERN AI Operations" },
      { property: "og:description", content: "Create and manage member airdrops." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Airdrops,
});

function Airdrops() {
  const { data } = useSuspenseQuery(adminOptions);
  const queryClient = useQueryClient();
  const addAirdrop = useServerFn(createAirdrop);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<AdminSnapshot["airdrops"][number] | null>(null);

  async function refresh() {
    await queryClient.invalidateQueries({ queryKey: ["admin-console"] });
  }

  async function submitCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    setBusy(true);
    const result = await addAirdrop({
      data: {
        title: String(values.get("title") ?? ""),
        description: String(values.get("description") ?? ""),
        asset: String(values.get("asset") ?? "USDT"),
        amount: Number(values.get("amount") ?? 0),
        status: String(values.get("status") ?? "draft"),
      },
    });
    setBusy(false);
    if (result.created) {
      toast.success(result.message);
      form.reset();
      await refresh();
    } else {
      toast.error(result.message);
    }
  }

  async function submitEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing) return;
    const values = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    const result = await saveAdminChanges({
      data: { kind: "airdrop", id: editing.id, values },
    });
    setBusy(false);
    if (result.ok) {
      toast.success(result.message);
      setEditing(null);
      await refresh();
    } else {
      toast.error(result.message);
    }
  }

  return (
    <ConsoleSection
      title="Airdrops"
      intro="Drafts stay hidden; live airdrops appear in every member's console."
    >
      <form onSubmit={submitCreate} className="grid max-w-3xl gap-5 rounded-lg border p-6">
        <div className="grid gap-5 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="title">Title</Label>
            <Input id="title" name="title" required maxLength={90} className="h-11" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="amount">Amount</Label>
            <Input id="amount" name="amount" type="number" min="0.01" step="0.01" required className="h-11" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="asset">Asset</Label>
            <Input id="asset" name="asset" defaultValue="USDT" maxLength={20} className="h-11" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="status">Status</Label>
            <select
              id="status"
              name="status"
              defaultValue="draft"
              className="h-11 w-full rounded-md border bg-background px-3 text-sm"
            >
              <option value="draft">Draft</option>
              <option value="live">Live</option>
              <option value="closed">Closed</option>
            </select>
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor="description">Description</Label>
          <Textarea id="description" name="description" maxLength={500} rows={3} />
        </div>
        <div>
          <Button type="submit" disabled={busy} className="h-11">
            {busy ? "Saving…" : "Save airdrop"}
          </Button>
        </div>
      </form>

      {data.airdrops.length === 0 ? (
        <Empty>No airdrops saved yet.</Empty>
      ) : (
        <ul className="divide-y rounded-lg border">
          {data.airdrops.map((a) => (
            <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm">
              <span className="font-medium">{a.title}</span>
              <span className="flex items-center gap-3">
                <StatusPill value={a.status} />
                <span className="text-muted-foreground">{money(a.amount, a.asset)}</span>
                <Button size="sm" variant="outline" onClick={() => setEditing(a)}>
                  <Pencil />
                  Edit
                </Button>
              </span>
            </li>
          ))}
        </ul>
      )}

      <Dialog open={!!editing} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent>
          {editing && (
            <form onSubmit={submitEdit} className="space-y-4">
              <DialogHeader>
                <DialogTitle>Edit {editing.title}</DialogTitle>
              </DialogHeader>
              <div className="space-y-2">
                <Label htmlFor="e-title">Title</Label>
                <Input id="e-title" name="title" defaultValue={editing.title} required maxLength={90} />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="e-amount">Amount</Label>
                  <Input id="e-amount" name="amount" type="number" min="0.01" step="0.01" defaultValue={editing.amount} required />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="e-asset">Asset</Label>
                  <Input id="e-asset" name="asset" defaultValue={editing.asset} maxLength={20} />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="e-status">Status</Label>
                <select
                  id="e-status"
                  name="status"
                  defaultValue={editing.status}
                  className="h-10 w-full rounded-md border bg-background px-3 text-sm"
                >
                  <option value="draft">Draft</option>
                  <option value="live">Live</option>
                  <option value="closed">Closed</option>
                </select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="e-description">Description</Label>
                <Textarea id="e-description" name="description" defaultValue={editing.description} maxLength={500} rows={3} />
              </div>
              <Button disabled={busy}>Save changes</Button>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </ConsoleSection>
  );
}

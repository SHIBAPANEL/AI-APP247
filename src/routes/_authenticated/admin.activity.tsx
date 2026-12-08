import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Check, X } from "lucide-react";
import { adminOptions } from "@/lib/console";
import { reviewNomination } from "@/lib/admin.functions";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ConsoleSection, Empty, StatusPill, shortDate } from "@/components/console/parts";

export const Route = createFileRoute("/_authenticated/admin/activity")({
  head: () => ({
    meta: [
      { title: "Activity | BITKERN AI Operations" },
      { name: "description", content: "Audit log, Alpha nominations and recent signups." },
      { property: "og:title", content: "Activity | BITKERN AI Operations" },
      { property: "og:description", content: "Audit log, Alpha nominations and recent signups." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Activity,
});

function Activity() {
  const { data } = useSuspenseQuery(adminOptions);
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);

  async function review(e: FormEvent<HTMLFormElement>, id: string, approve: boolean) {
    e.preventDefault();
    const note = String(new FormData(e.currentTarget).get("note") ?? "");
    setBusy(true);
    const result = await reviewNomination({ data: { id, approve, note } });
    setBusy(false);
    if (result.ok) {
      toast.success(result.message);
      await queryClient.invalidateQueries({ queryKey: ["admin-console"] });
    } else {
      toast.error(result.message);
    }
  }

  const recentSignups = [...data.members]
    .sort((a, b) => b.joinedAt.localeCompare(a.joinedAt))
    .slice(0, 10);

  return (
    <div className="space-y-10">
      <ConsoleSection
        title="Alpha nominations"
        intro="Alpha leaders nominate Nano members; the operations team makes the final decision."
      >
        {data.nominations.length === 0 ? (
          <Empty>No Alpha nominations to review.</Empty>
        ) : (
          <div className="space-y-4">
            {data.nominations.map((n) => (
              <article key={n.id} className="rounded-lg border p-5">
                <div className="flex flex-wrap justify-between gap-3">
                  <div>
                    <h3 className="font-medium">
                      {data.members.find((m) => m.id === n.nomineeId)?.name ?? "Nano user"}
                    </h3>
                    <p className="text-xs text-muted-foreground">
                      Nominated by {data.members.find((m) => m.id === n.nominatedBy)?.name ?? "Alpha leader"} ·{" "}
                      {shortDate(n.createdAt)}
                    </p>
                  </div>
                  <StatusPill value={n.status} />
                </div>
                <p className="my-4 text-sm">{n.reason}</p>
                {n.status === "pending" ? (
                  <form onSubmit={(e) => void review(e, n.id, true)} className="space-y-3">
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
                          if (form)
                            void review(
                              { preventDefault: () => {}, currentTarget: form } as unknown as FormEvent<HTMLFormElement>,
                              n.id,
                              false,
                            );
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
            ))}
          </div>
        )}
      </ConsoleSection>

      <ConsoleSection title="Recent signups" intro="The newest member accounts.">
        {recentSignups.length === 0 ? (
          <Empty>No members yet.</Empty>
        ) : (
          <ul className="divide-y rounded-lg border text-sm">
            {recentSignups.map((m) => (
              <li key={m.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                <span>
                  <span className="font-medium">{m.name}</span>{" "}
                  <span className="font-mono text-xs text-muted-foreground">@{m.username}</span>
                </span>
                <span className="flex items-center gap-3">
                  <span className="capitalize text-muted-foreground">{m.role}</span>
                  <StatusPill value={m.status} />
                  <span className="text-muted-foreground">{shortDate(m.joinedAt)}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </ConsoleSection>

      <ConsoleSection title="Audit log" intro="Every administrative action, newest first.">
        {data.audit.length === 0 ? (
          <Empty>No administrative actions recorded yet.</Empty>
        ) : (
          <ul className="divide-y rounded-lg border text-sm">
            {data.audit.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0"><span className="font-mono text-xs">{a.action.replaceAll("_", " ")}</span>{a.target.startsWith("{") && <p className="mt-1 break-words text-xs text-muted-foreground">{auditDetail(a.target, data.members)}</p>}</div>
                <span className="text-muted-foreground">{shortDate(a.createdAt)}</span>
              </li>
            ))}
          </ul>
        )}
      </ConsoleSection>
    </div>
  );
}

function auditDetail(target: string, members: { id: string; name: string }[]) {
  try {
    const detail = JSON.parse(target) as Record<string, unknown>;
    const name = (id: unknown) => members.find(m => m.id === id)?.name ?? (id ? "Former account" : "Unassigned");
    if (detail["category"]) return `${name(detail["alpha"])} · ${String(detail["category"])} · ${detail["amount"]} ${detail["asset"]} · ${String(detail["reason"] ?? "")}`;
    return detail["member"] ? `${name(detail["member"])}: ${name(detail["previous_leader"])} → ${name(detail["new_leader"])}${detail["reason"] ? ` · ${String(detail["reason"])}` : ""}` :
      `${name(detail["alpha"])}: ${detail["previous_rate"] ?? "Not set"} → ${detail["rate"]}% · ${String(detail["reason"] ?? "")}`;
  } catch { return "Recorded change"; }
}

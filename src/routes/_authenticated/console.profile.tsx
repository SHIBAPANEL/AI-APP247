import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { consoleOptions } from "@/lib/console";
import { catalogOptions } from "@/lib/platform";
import { joinUnderReferral, updateMemberProfile } from "@/lib/console.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { ConsoleSection, StatusPill } from "@/components/console/parts";

export const Route = createFileRoute("/_authenticated/console/profile")({
  head: () => ({
    meta: [
      { title: "My profile | BITKERN AI" },
      { name: "description", content: "Manage the details on your Bitkern AI member profile." },
      { property: "og:title", content: "My profile | BITKERN AI" },
      {
        property: "og:description",
        content: "Manage the details on your Bitkern AI member profile.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Profile,
});

function Profile() {
  const { data } = useSuspenseQuery(consoleOptions);
  const { data: catalog } = useSuspenseQuery(catalogOptions);
  const queryClient = useQueryClient();
  const save = useServerFn(updateMemberProfile);
  const join = useServerFn(joinUnderReferral);
  const [busy, setBusy] = useState(false);
  const [code, setCode] = useState("");
  const [visible, setVisible] = useState(data.profile.leaderboardVisible);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    setBusy(true);
    const result = await save({
      data: {
        leaderboardVisible: visible,
        displayName: String(values.get("displayName") ?? ""),
        preferredNetwork: String(values.get("preferredNetwork") ?? ""),
        walletAddress: String(values.get("walletAddress") ?? ""),
      },
    });
    setBusy(false);
    if (result.saved) {
      toast.success(result.message);
      queryClient.invalidateQueries({ queryKey: ["member-console"] });
    } else {
      toast.error(result.message);
    }
  }

  async function linkCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    const result = await join({ data: { code } });
    setBusy(false);
    if (result.joined) {
      toast.success(result.message);
      setCode("");
      queryClient.invalidateQueries({ queryKey: ["member-console"] });
    } else {
      toast.error(result.message);
    }
  }

  return (
    <div className="space-y-10">
      <ConsoleSection
        title="Your profile"
        intro="These details are used across your member area and invitation records."
      >
        <form onSubmit={submit} className="grid max-w-2xl gap-5 rounded-lg border p-6">
          <div className="space-y-2">
            <Label htmlFor="displayName">Display name</Label>
            <Input
              id="displayName"
              name="displayName"
              defaultValue={data.profile.displayName}
              maxLength={80}
              className="h-11"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="preferredNetwork">Preferred network</Label>
            <Input
              id="preferredNetwork"
              name="preferredNetwork"
              list="network-options"
              defaultValue={data.profile.preferredNetwork}
              placeholder="Not selected"
              maxLength={60}
              className="h-11"
            />
            <datalist id="network-options">
              {catalog.networks.map((n) => (
                <option key={n.name} value={n.name} />
              ))}
            </datalist>
          </div>
          <div className="space-y-2">
            <Label htmlFor="walletAddress">Payout address</Label>
            <Input
              id="walletAddress"
              name="walletAddress"
              defaultValue={data.profile.walletAddress}
              placeholder="Where rewards would be sent"
              maxLength={120}
              className="h-11 font-mono"
            />
            <p className="text-xs text-muted-foreground">
              We never ask for your seed phrase or private keys.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Checkbox
              id="board-visible"
              checked={visible}
              onCheckedChange={(v) => setVisible(v === true)}
            />
            <Label htmlFor="board-visible">Show my name and earned badges on the leaderboard</Label>
          </div>
          <div>
            <Button type="submit" disabled={busy} className="h-11">
              {busy ? "Saving…" : "Save changes"}
            </Button>
          </div>
        </form>
      </ConsoleSection>

      <ConsoleSection
        title="Invitation link"
        intro={
          data.profile.referredBy
            ? "Your account is already linked to an invitation."
            : "If someone invited you, enter their code to keep the link on record."
        }
      >
        {data.profile.referredBy ? (
          <p className="max-w-2xl rounded-lg border px-4 py-3 text-sm text-muted-foreground">
            This account is linked to an existing invitation.
          </p>
        ) : (
          <form
            onSubmit={linkCode}
            className="flex max-w-2xl flex-wrap items-end gap-3 rounded-lg border p-6"
          >
            <div className="min-w-48 flex-1 space-y-2">
              <Label htmlFor="code">Invitation code</Label>
              <Input
                id="code"
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="8-character code"
                maxLength={12}
                className="h-11 font-mono"
              />
            </div>
            <Button type="submit" disabled={busy || code.trim().length < 4} className="h-11">
              Join team
            </Button>
          </form>
        )}
      </ConsoleSection>

      <ConsoleSection title="Identity verification">
        <div className="flex max-w-2xl flex-wrap items-center justify-between gap-4 border-y py-5"><StatusPill value={data.kycStatus} /><Button asChild variant="outline"><Link to="/console/kyc">Open identity verification</Link></Button></div>
      </ConsoleSection>

      <ConsoleSection title="Account">
        <dl className="max-w-2xl divide-y rounded-lg border">
          <div className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
            <dt className="text-muted-foreground">Invitation code</dt>
            <dd className="font-mono">{data.profile.referralCode}</dd>
          </div>
          <div className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
            <dt className="text-muted-foreground">Console level</dt>
            <dd className="capitalize">{data.roles.join(", ") || "nano"}</dd>
          </div>
          <div className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
            <dt className="text-muted-foreground">Identity check</dt>
            <dd>
              <StatusPill value={data.kycStatus} />
            </dd>
          </div>
        </dl>
      </ConsoleSection>
    </div>
  );
}

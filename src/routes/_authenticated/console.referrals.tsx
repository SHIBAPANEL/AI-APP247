import { createFileRoute, Link } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { ArrowUpFromLine, Copy, UserPlus, Users } from "lucide-react";
import { consoleOptions } from "@/lib/console";
import {
  answerTeamRequest,
  cancelTeamApplication,
  applyToTeam,
  inviteToTeam,
  nominateAlpha,
} from "@/lib/console.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { canBuildTeam } from "@/lib/recognition";
import { Label } from "@/components/ui/label";
import {
  ConsoleSection,
  Empty,
  Figure,
  Note,
  StatusPill,
  money,
  shortDate,
} from "@/components/console/parts";
import type { ConsoleSnapshot } from "@/lib/console-types";
import { AlphaDownline } from "@/components/console/AlphaDownline";
import { commissionLabel } from "@/lib/leadership";
import { referralRewardsEarned } from "@/lib/balance";
import { withdrawalOptions } from "@/components/console/EarningsWithdrawal";

export const Route = createFileRoute("/_authenticated/console/referrals")({
  head: () => ({
    meta: [
      { title: "Referrals & network | BITKERN AI" },
      {
        name: "description",
        content: "Your Bitkern AI invitation link, network tree and commission records.",
      },
      { property: "og:title", content: "Referrals & network | BITKERN AI" },
      {
        property: "og:description",
        content: "Your Bitkern AI invitation link, network tree and commission records.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Referrals,
});

function TeamSection({ data }: { data: ConsoleSnapshot }) {
  const isAlpha = canBuildTeam(data.roles);
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);
  const refresh = () => queryClient.invalidateQueries({ queryKey: consoleOptions.queryKey });

  const awaitingMe = data.teamRequests.filter((r) => r.status === "pending" && r.awaitsMe);
  const mine = data.teamRequests.filter((r) => r.direction === "apply" && !r.awaitsMe);

  async function run(action: Promise<{ ok: boolean; message: string }>) {
    setBusy(true);
    try {
      const result = await action;
      if (result.ok) toast.success(result.message);
      else toast.error(result.message);
      await refresh();
    } catch {
      toast.error("We couldn't continue right now. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  const apply = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const leaderUsername = String(new FormData(form).get("leader_username") ?? "");
    void run(applyToTeam({ data: { leaderUsername } })).then(() => form.reset());
  };

  const invite = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const memberUsername = String(new FormData(form).get("member_username") ?? "");
    void run(inviteToTeam({ data: { memberUsername } })).then(() => form.reset());
  };

  return (
    <>
      <ConsoleSection
        title={isAlpha ? "Your leadership" : "Your Leader"}
        intro={isAlpha ? "Your team applications and invitations." : "Apply to join any active Nano or Alpha member’s downline. They must approve your request."}
      >
        {data.leader ? (
          <div className="panel-ai flex items-center gap-4 p-5">
            <Users className="h-6 w-6 shrink-0 text-primary" />
            <div>
              <p className="font-medium">{data.leader.name}</p>
              <p className="font-mono text-xs text-muted-foreground">@{data.leader.username}</p>
            </div>
            <StatusPill value="active" />
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-2">
            <form onSubmit={apply} className="space-y-3 rounded-lg border p-5">
              <Label htmlFor="leader_username">Apply to join a member’s downline</Label>
              <div className="flex gap-2">
                <Input
                  id="leader_username"
                  name="leader_username"
                  placeholder="Enter leader username"
                  className="h-10"
                  required
                />
                <Button type="submit" disabled={busy} className="h-10 shrink-0">
                  Apply
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">
                Any Nano or Alpha member may apply to any active Nano or Alpha leader. The selected leader must approve your request.
              </p>
            </form>
            <div className="space-y-3 rounded-lg border p-5">
              <p className="text-sm font-medium">Invitations waiting for you</p>
              {awaitingMe.filter((r) => r.direction === "invite").length === 0 ? (
                <p className="text-xs text-muted-foreground">No invitations right now.</p>
              ) : (
                <ul className="space-y-2">
                  {awaitingMe
                    .filter((r) => r.direction === "invite")
                    .map((r) => (
                      <li
                        key={r.id}
                        className="flex items-center justify-between gap-3 rounded-md border px-3 py-2 text-sm"
                      >
                        <span>
                          {r.otherName}{" "}
                          <span className="font-mono text-xs text-muted-foreground">
                            @{r.otherUsername}
                          </span>
                        </span>
                        <span className="flex gap-2">
                          <Button
                            size="sm"
                            disabled={busy}
                            onClick={() =>
                              void run(answerTeamRequest({ data: { id: r.id, accept: true } }))
                            }
                          >
                            Accept
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={busy}
                            onClick={() =>
                              void run(answerTeamRequest({ data: { id: r.id, accept: false } }))
                            }
                          >
                            Decline
                          </Button>
                        </span>
                      </li>
                    ))}
                </ul>
              )}
            </div>
          </div>
        )}
      {data.leader && (
        <div className="space-y-3 rounded-lg border p-5">
          <p className="text-sm font-medium">Invitations waiting for you</p>
          {data.teamRequestsStatus !== "ready" ? (
            <Note>Invitations could not be loaded. Refresh the page to try again.</Note>
          ) : awaitingMe.filter((r) => r.direction === "invite").length === 0 ? (
            <p className="text-xs text-muted-foreground">No invitations right now.</p>
          ) : (
            <ul className="space-y-2">
              {awaitingMe.filter((r) => r.direction === "invite").map((r) => (
                <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 rounded-md border px-3 py-2 text-sm">
                  <span>{r.otherName} <span className="font-mono text-xs text-muted-foreground">@{r.otherUsername}</span></span>
                  <span className="flex gap-2">
                    <Button size="sm" disabled={busy} onClick={() => void run(answerTeamRequest({ data: { id: r.id, accept: true } }))}>Accept</Button>
                    <Button size="sm" variant="outline" disabled={busy} onClick={() => void run(answerTeamRequest({ data: { id: r.id, accept: false } }))}>Decline</Button>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      {data.teamRequestsStatus !== "ready" && <Note>Team applications could not be loaded. Refresh the page to try again.</Note>}
        <div className="space-y-3 rounded-lg border p-5">
          <p className="text-sm font-medium">Requests to join your downline</p>
          {awaitingMe.filter((r) => r.direction === "apply").length === 0 ? (
            <p className="text-xs text-muted-foreground">No pending requests to join your downline.</p>
          ) : (
            <ul className="space-y-2">
              {awaitingMe.filter((r) => r.direction === "apply").map((r) => (
                <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 rounded-md border px-4 py-3 text-sm">
                  <span>{r.otherName} <span className="font-mono text-xs text-muted-foreground">@{r.otherUsername}</span> wants to join your downline</span>
                  <span className="flex gap-2">
                    <Button size="sm" disabled={busy} onClick={() => void run(answerTeamRequest({ data: { id: r.id, accept: true } }))}>Accept</Button>
                    <Button size="sm" variant="outline" disabled={busy} onClick={() => void run(answerTeamRequest({ data: { id: r.id, accept: false } }))}>Reject</Button>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="space-y-3 rounded-lg border p-5">
          <p className="text-sm font-medium">Requests I made to join someone</p>
          {mine.length === 0 ? (
            <p className="text-xs text-muted-foreground">You have not made any requests to join a downline.</p>
          ) : (
            <ul className="space-y-2">
              {mine.map((r) => (
                <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 rounded-md border px-4 py-3 text-sm">
                  <span>
                    Your request to join {r.otherName}
                    <span className="ml-2 font-mono text-xs text-muted-foreground">@{r.otherUsername}</span>
                  </span>
                  <span className="flex items-center gap-2">
                    <StatusPill value={r.status} />
                    {r.status === "pending" && (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={busy}
                        onClick={() => void run(cancelTeamApplication({ data: { id: r.id } }))}
                      >
                        Cancel request
                      </Button>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </ConsoleSection>

      {isAlpha && (
        <ConsoleSection
          title="Grow your team"
          intro="Invite a member by their username. They accept from their own console."
        >
          <form onSubmit={invite} className="flex max-w-md gap-2">
            <Input
              id="member_username"
              name="member_username"
              placeholder="member username"
              className="h-10"
              required
            />
            <Button type="submit" variant="outline" disabled={busy} className="h-10 shrink-0">
              <UserPlus />
              Invite
            </Button>
          </form>

        </ConsoleSection>
      )}
    </>
  );
}

function Referrals() {
  const { data } = useSuspenseQuery(consoleOptions);
  const isAlpha = canBuildTeam(data.roles);
  const [copied, setCopied] = useState(false);
  const link = `${typeof window === "undefined" ? "" : window.location.origin}/register?ref=${encodeURIComponent(data.profile.username)}`;

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      toast.success("Invitation link copied");
    } catch {
      toast.error("Your browser blocked copying. Select the link and copy it manually.");
    }
  }

  return (
    <div className="space-y-10">
      {(
        <ConsoleSection
          title="Your invitation link"
          intro={isAlpha ? "Invite Nano members to join your network. Alpha access is private and requires an Alpha recommendation. New referrals made while you are Alpha earn 10% on their first confirmed deposit only; existing Nano downlines keep their original 5% direct reward." : "Nano registration is open. Share your link with anyone and earn a 5% direct bonus on confirmed deposits. Nano members receive no lineage or multi-generational rewards."}
        >
          <div className="flex flex-wrap items-center gap-3">
            <code className="flex-1 truncate rounded-md border bg-surface px-4 py-3 font-mono text-sm">
              {link}
            </code>
            <Button variant="outline" onClick={() => void copyLink()}>
              <Copy />
              {copied ? "Copied" : "Copy link"}
            </Button>
          </div>
        </ConsoleSection>
      )}

      <ReferralRewardBalance commissions={data.commissions} />

      {!isAlpha && <NanoReferralNetwork data={data} />}
      <TeamSection data={data} />
      {isAlpha && <NominationSection data={data} />}

      {isAlpha && (
        <>
          <AlphaDownline userId={data.profile.id} />
        </>
      )}
      <ConsoleSection title="Commission records">
        <Note>
          Direct referral bonus: {isAlpha ? "Existing Nano downlines retain 5% on confirmed direct deposits; new Alpha referrals earn 10% on their first confirmed deposit only." : "5% on confirmed direct deposits."} Nano members do not receive lineage rewards. Pending and reversed rewards cannot be withdrawn.
        </Note>
        {data.commissions.length === 0 ? (
          <p className="rounded-lg border border-dashed px-6 py-10 text-center text-sm text-muted-foreground">
            No commission records yet.
          </p>
        ) : (
          <ul className="divide-y rounded-lg border">
            {data.commissions.map((c) => (
              <li key={c.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                <span>{commissionLabel(c.category)}{c.depositId ? ` · ${c.rate ?? 0}%` : ""}</span>
                <span className="flex items-center gap-3">
                  <StatusPill value={c.status} />
                  <span>{money(c.amount, c.asset)}</span>
                  <span className="text-xs text-muted-foreground">{shortDate(c.createdAt)}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </ConsoleSection>
    </div>
  );
}

function NanoReferralNetwork({ data }: { data: ConsoleSnapshot }) {
  const referrals = data.referral.tree.filter((member) => member.depth === 1);
  return (
    <ConsoleSection title="Your direct referrals" intro="Your direct referrals only. Nano accounts do not have a multi-generation team tree.">
      {data.referral.status !== "ready" ? (
        <Empty>Your referral network could not be loaded. Refresh the page to try again.</Empty>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            <Figure label="Direct referrals" value={String(data.referral.direct)} />
            <Figure label="Network visible to you" value={String(data.referral.total)} hint="Direct referrals only" />
          </div>
          {referrals.length === 0 ? (
            <Empty>No direct referrals yet. Share your invitation link to get started.</Empty>
          ) : (
            <ul className="divide-y rounded-lg border">
              {referrals.map((member) => (
                <li key={member.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm">
                  <div className="min-w-0">
                    <p className="font-medium">{member.name}</p>
                    <p className="font-mono text-xs text-muted-foreground">@{member.code}</p>
                  </div>
                  <p className="text-xs text-muted-foreground">Joined {shortDate(member.joinedAt)}</p>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </ConsoleSection>
  );
}

function ReferralRewardBalance({ commissions }: { commissions: ConsoleSnapshot["commissions"] }) {
  const { data } = useSuspenseQuery(withdrawalOptions);
  return <section className="space-y-4 border-y py-6">
    <h2 className="text-2xl font-semibold">Referral rewards</h2>
    <div className="grid gap-6 sm:grid-cols-2">
      <div>
        <p className="text-sm text-muted-foreground">Total referral rewards earned</p>
        <p className="mt-2 font-mono text-3xl font-semibold text-primary">{money(referralRewardsEarned(commissions))}</p>
        <p className="mt-2 text-xs leading-relaxed text-muted-foreground">Credited direct referral bonuses from confirmed deposits, before withdrawals. Included in your earnings—not an extra wallet balance.</p>
      </div>
      <div>
        <p className="text-sm text-muted-foreground">Available for withdrawal</p>
        <p className="mt-2 font-mono text-3xl font-semibold text-primary">{data.ready ? money(data.available) : "—"}</p>
        <p className="mt-2 text-xs leading-relaxed text-muted-foreground">Your shared earnings balance, including referral and bot rewards, after reserved withdrawals.</p>
        <Button asChild className="mt-4" disabled={!data.ready || !data.eligible || data.available <= 0}>
          {data.ready && data.eligible && data.available > 0
            ? <Link to="/console/funding" hash="withdrawals"><ArrowUpFromLine className="h-4 w-4" />Withdraw rewards</Link>
            : <span><ArrowUpFromLine className="h-4 w-4" />Withdraw rewards</span>}
        </Button>
        {!data.ready && <p className="mt-2 text-xs text-warning">Withdrawal balance is unavailable.</p>}
        {data.ready && !data.eligible && <p className="mt-2 text-xs text-warning">An active account and approved identity are required.</p>}
      </div>
    </div>
  </section>;
}

function NominationSection({ data }: { data: ConsoleSnapshot }) {
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget,
      values = new FormData(form);
    setBusy(true);
    try {
      const result = await nominateAlpha({
        data: {
          username: String(values.get("username") ?? ""),
          reason: String(values.get("reason") ?? ""),
        },
      });
      if (result.ok) {
        toast.success(result.message);
        form.reset();
        await queryClient.invalidateQueries({ queryKey: consoleOptions.queryKey });
      } else toast.error(result.message);
    } catch {
      toast.error("We couldn't send the nomination.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <ConsoleSection
      title="Nominate an Alpha leader"
      intro="Recommend a Nano user. Alpha access is granted only after the admin team's approval."
    >
      <form onSubmit={submit} className="max-w-xl space-y-4">
        <div className="space-y-2">
          <Label htmlFor="nominee">Nano username</Label>
          <Input
            id="nominee"
            name="username"
            required
            minLength={3}
            maxLength={20}
            placeholder="nano username"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="nomination-reason">Why are you recommending them?</Label>
          <Textarea
            id="nomination-reason"
            name="reason"
            required
            minLength={10}
            maxLength={1000}
            rows={3}
          />
        </div>
        <Button disabled={busy}>
          <UserPlus />
          {busy ? "Sending…" : "Send nomination"}
        </Button>
      </form>
      {data.nominations
        .filter((n) => n.nominatedBy === data.profile.id)
        .map((n) => (
          <div
            key={n.id}
            className="flex flex-wrap items-center justify-between gap-3 border-t py-4"
          >
            <span className="text-sm">
              {n.reason}
              <span className="mt-1 block text-xs text-muted-foreground">
                {shortDate(n.createdAt)}
                {n.reviewNote && ` · ${n.reviewNote}`}
              </span>
            </span>
            <StatusPill value={n.status} />
          </div>
        ))}
    </ConsoleSection>
  );
}

import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Trophy, Award, ArrowUpRight, RefreshCw } from "lucide-react";
import { getRecognitionBoard } from "@/lib/console.functions";
import { consoleOptions } from "@/lib/console";
import { meta } from "@/components/site/SiteShell";
import { BadgeArt } from "@/components/console/BadgeArt";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const boardOptions = queryOptions({
  queryKey: ["recognition-board"],
  queryFn: () => getRecognitionBoard(),
});
export const Route = createFileRoute("/_authenticated/console/leaderboard")({
  loader: ({ context }) => context.queryClient.ensureQueryData(boardOptions),
  head: () =>
    meta(
      "Recognition leaderboard",
      "Celebrate earned badges and reviewed achievements across the Bitkern AI community.",
    ),
  component: Leaderboard,
  errorComponent: LeaderboardError,
  notFoundComponent: () => <p className="text-muted-foreground">Leaderboard not found.</p>,
});

function LeaderboardError() {
  const router = useRouter();
  const queryClient = useQueryClient();
  return (
    <section className="space-y-5 py-8" role="alert">
      <Trophy className="h-10 w-10 text-primary" />
      <h1 className="text-2xl font-semibold">Leaderboard temporarily unavailable</h1>
      <p className="text-sm text-muted-foreground">Your console is still available. Please try again.</p>
      <div className="flex flex-wrap gap-3">
        <Button onClick={async () => {
          await queryClient.resetQueries({ queryKey: boardOptions.queryKey });
          await router.invalidate();
        }}><RefreshCw />Try again</Button>
        <Button asChild variant="outline"><Link to="/console">Back to console</Link></Button>
      </div>
    </section>
  );
}

function Leaderboard() {
  const { data: board, refetch, isFetching } = useSuspenseQuery(boardOptions),
    { data: me } = useSuspenseQuery(consoleOptions);
  const all = board.entries;
  const [tier, setTier] = useState("all");
  const rows = all.filter((r) => tier === "all" || r.tier === tier);
  const own = all.find((r) => r.id === me.profile.id);
  return (
    <div className="space-y-8">
      <section className="relative overflow-hidden border-b pb-8">
        <BadgeArt
          variant={7}
          className="pointer-events-none absolute -right-8 -top-5 w-48 opacity-30 sm:right-8 sm:w-64"
        />
        <div className="relative max-w-xl">
          <p className="eyebrow flex items-center gap-2">
            <Trophy className="h-4 w-4" />
            Community recognition
          </p>
          <h1 className="mt-3 text-3xl font-semibold sm:text-4xl">The achievement board</h1>
          <p className="mt-3 text-sm text-muted-foreground">
            Recognising contribution. Celebrating progress.
          </p>
          <div className="mt-6 flex flex-wrap gap-6">
            <div>
              <p className="text-xs text-muted-foreground">Your rank</p>
              <p className="font-mono text-2xl">{own ? `#${own.rank}` : "—"}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Your earned badges</p>
              <p className="font-mono text-2xl text-primary">{me.badges.length}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Recognised users</p>
              <p className="font-mono text-2xl">{all.length}</p>
            </div>
          </div>
        </div>
      </section>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="inline-flex gap-1 rounded-lg border p-1" aria-label="Leaderboard group">
          {[
            ["all", "Everyone"],
            ["nano", "Nano"],
            ["alpha", "Alpha"],
          ].map(([value, label]) => (
            <Button
              key={value}
              size="sm"
              variant={tier === value ? "secondary" : "ghost"}
              onClick={() => setTier(value ?? "all")}
              aria-pressed={tier === value}
            >
              {label}
            </Button>
          ))}
        </div>
        <p className="text-xs text-muted-foreground">
          Ranked by awarded badges · Equal counts share rank
        </p>
      </div>
      {board.status !== "ready" ? (
        <section className="flex flex-col items-center border-y py-12 text-center" role="status">
          <BadgeArt variant={2} className="w-40" />
          <h2 className="mt-4 text-xl font-semibold">Leaderboard temporarily unavailable</h2>
          <p className="mt-2 max-w-md text-sm text-muted-foreground">
            {board.status === "setup_required"
              ? "Community recognition is not ready on this site yet. Your earned badges are still available."
              : "We couldn't load community recognition. Please try again."}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Button variant="outline" disabled={isFetching} onClick={() => void refetch()}>
              <RefreshCw className={cn(isFetching && "animate-spin")} />Try again
            </Button>
            <Button asChild variant="outline"><Link to="/console/badges"><Award />View badges</Link></Button>
          </div>
        </section>
      ) : rows.length === 0 ? (
        <section className="flex flex-col items-center border-y py-12 text-center">
          <BadgeArt variant={2} className="w-40" />
          <h2 className="mt-4 text-xl font-semibold">Your next achievement starts here</h2>
          <p className="mt-2 max-w-md text-sm text-muted-foreground">
            No recognised users in this group yet. Only awarded badges count, and users choose
            whether to appear.
          </p>
          <Button asChild variant="outline" className="mt-6">
            <Link to="/console/badges">
              <Award />
              View badges
              <ArrowUpRight />
            </Link>
          </Button>
        </section>
      ) : (
        <>
          <div className="grid items-end gap-4 sm:grid-cols-3">
            {rows.slice(0, 3).map((r, i) => (
              <article
                key={r.id}
                className={cn(
                  "panel-ai relative flex flex-col items-center p-6 text-center",
                  i === 0 && "border-primary/50",
                )}
              >
                <span className="absolute left-4 top-4 font-mono text-sm text-muted-foreground">
                  #{r.rank}
                </span>
                <BadgeArt variant={i === 0 ? 7 : i + 1} className="w-36" />
                <h2 className="mt-2 max-w-full break-words text-lg font-semibold">{r.name}</h2>
                <p className="font-mono text-xs text-muted-foreground">
                  @{r.username} · {r.tier === "alpha" ? "Alpha leader" : "Nano Console"}
                </p>
                <p className="mt-4 font-mono text-xl text-primary">
                  {r.badges}
                  <span className="ml-2 font-sans text-xs text-muted-foreground">
                    earned badges
                  </span>
                </p>
              </article>
            ))}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b text-xs text-muted-foreground">
                <tr>
                  <th className="py-3 pr-4">Rank</th>
                  <th className="py-3">User</th>
                  <th className="py-3">Console</th>
                  <th className="py-3 text-right">Badges</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr
                    key={r.id}
                    className={cn("border-b", r.id === me.profile.id && "bg-primary/5")}
                  >
                    <td className="py-4 font-mono">#{r.rank}</td>
                    <td className="py-4">
                      <span className="font-medium">
                        {r.name}
                        {r.id === me.profile.id && " (you)"}
                      </span>
                      <span className="block font-mono text-xs text-muted-foreground">
                        @{r.username}
                      </span>
                    </td>
                    <td className="py-4 capitalize">{r.tier}</td>
                    <td className="py-4 text-right font-mono text-primary">{r.badges}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
      {!me.profile.leaderboardVisible && (
        <div className="flex flex-wrap items-center justify-between gap-4 border-t pt-5">
          <p className="text-sm text-muted-foreground">
            Your profile is private on the leaderboard.
          </p>
          <Button asChild variant="outline">
            <Link to="/console/profile">
              Manage visibility
              <ArrowUpRight />
            </Link>
          </Button>
        </div>
      )}
    </div>
  );
}

import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Award, ArrowUpRight, LockKeyhole, Check } from "lucide-react";
import { consoleOptions } from "@/lib/console";
import { catalogOptions } from "@/lib/platform";
import { ConsoleSection, shortDate } from "@/components/console/parts";
import { BadgeArt } from "@/components/console/BadgeArt";
import { badgeKey, badgeProgress, canBuildTeam, personalBadges } from "@/lib/recognition";
import { meta } from "@/components/site/SiteShell";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/console/badges")({
  loader: ({ context }) => context.queryClient.ensureQueryData(catalogOptions),
  head: () =>
    meta(
      "Badges & milestones",
      "Your earned Bitkern AI badges, active-staker milestones and reviewed leadership recognition.",
    ),
  component: Badges,
});
function Badges() {
  const { data } = useSuspenseQuery(consoleOptions),
    { data: catalog } = useSuspenseQuery(catalogOptions);
  const isAlpha = canBuildTeam(data.roles);
  const all = [...catalog.recruitBadges, ...catalog.alphaBadges];
  const collection = personalBadges(data.badges, data.profile.joinedAt);
  return (
    <div className="space-y-10">
      <section className="relative overflow-hidden border-b pb-8">
        <BadgeArt
          variant={7}
          className="pointer-events-none absolute right-0 top-0 hidden w-52 opacity-25 sm:block"
        />
        <div className="relative max-w-xl">
          <p className="eyebrow flex items-center gap-2">
            <Award className="h-4 w-4" />
            Recognition vault
          </p>
          <h1 className="mt-3 text-3xl font-semibold sm:text-4xl">
            Your achievements,
            <br />
            forged in progress.
          </h1>
          <p className="mt-4 text-sm text-muted-foreground">
            Welcome to your journey. Collect recognition as you grow.
          </p>
          <div className="mt-6 flex items-center gap-6">
            <p className="font-mono text-3xl text-primary">
              {collection.length}
              <span className="ml-2 font-sans text-xs text-muted-foreground">earned badges</span>
            </p>
            <Button asChild size="sm" variant="outline">
              <Link to="/console/leaderboard">
                Leaderboard
                <ArrowUpRight />
              </Link>
            </Button>
          </div>
        </div>
      </section>
      <ConsoleSection title="Your collection">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {collection.map((b) => (
              <article key={b.key} className="panel-ai flex flex-col items-center p-5 text-center">
                <BadgeArt
                  variant={Math.max(
                    0,
                    all.findIndex((a) => badgeKey(a.name) === b.key),
                  )}
                />
                <h3 className="font-semibold">{b.name}</h3>
                <span className="mt-2 flex items-center gap-1 text-xs text-primary">
                  <Check className="h-3 w-3" />
                  {b.key === "welcome" ? "Joined" : "Awarded"} {shortDate(b.awardedAt)}
                </span>
              </article>
            ))}
          </div>
      </ConsoleSection>
      {isAlpha && (
        <>
          <ConsoleSection
            title="Recruitment milestones"
            intro={`${data.activeDirectStakers} direct active stakers · Awards require verification.`}
          >
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {catalog.recruitBadges.map((b, i) => {
                const earned = data.badges.some((a) => a.key === badgeKey(b.name));
                return (
                  <article key={b.name} className="panel-ai p-5">
                    <BadgeArt variant={i} locked={!earned} className="mx-auto w-44" />
                    <h3 className="font-semibold">{b.name}</h3>
                    <p className="mt-2 text-xs text-muted-foreground">
                      {b.count.toLocaleString()} direct active stakers
                    </p>
                    <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full bg-primary"
                        style={{ width: `${badgeProgress(data.activeDirectStakers, b.count)}%` }}
                      />
                    </div>
                    <div className="mt-3 flex items-center justify-between text-xs">
                      <span className="font-mono text-muted-foreground">
                        {Math.min(data.activeDirectStakers, b.count)} / {b.count}
                      </span>
                      <span className="flex items-center gap-1 text-primary">
                        {earned ? (
                          <Check className="h-3 w-3" />
                        ) : (
                          <LockKeyhole className="h-3 w-3" />
                        )}
                        {earned ? "Earned" : "Not awarded"}
                      </span>
                    </div>
                  </article>
                );
              })}
            </div>
          </ConsoleSection>
          <ConsoleSection
            title="Alpha honours"
            intro="Leadership recognition, reviewed by the admin team."
          >
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {catalog.alphaBadges.map((b, i) => (
                <article key={b.name} className="panel-ai p-5">
                  <BadgeArt
                    variant={i + 5}
                    locked={!data.badges.some((a) => a.key === badgeKey(b.name))}
                    className="mx-auto w-44"
                  />
                  <h3 className="font-semibold">{b.name}</h3>
                  <p className="mt-2 text-sm text-muted-foreground">{b.criteria}</p>
                </article>
              ))}
            </div>
          </ConsoleSection>
        </>
      )}
    </div>
  );
}

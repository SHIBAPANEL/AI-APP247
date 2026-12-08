import { createFileRoute } from "@tanstack/react-router";
import { BadgeArt } from "@/components/console/BadgeArt";
import { PageHero, Section, meta } from "@/components/site/SiteShell";
import { useSuspenseQuery } from "@tanstack/react-query";
import { catalogOptions } from "@/lib/platform";

export const Route = createFileRoute("/badges")({
  head: () =>
    meta(
      "Badges & Recognition",
      "Alpha leadership and recruit badges recognising community contribution on BITKERN AI.",
    ),
  loader: ({ context }) => context.queryClient.ensureQueryData(catalogOptions),
  component: PublicBadges,
});
function PublicBadges() {
  const {
    data: { alphaBadges, recruitBadges },
  } = useSuspenseQuery(catalogOptions);
  return (
    <>
      <PageHero
        eyebrow="Recognition"
        title="Badges and achievements"
        intro="Leadership badges are reviewed by our team. Recruit badges follow eligible direct active staker counts."
      />
      <Section>
        <h2 className="mb-6 text-2xl font-semibold">Alpha leadership</h2>
        <div className="grid gap-4 md:grid-cols-3 lg:grid-cols-3">
          {alphaBadges.map((b, i) => (
            <div key={b.name} className="panel-ai p-7">
              <BadgeArt variant={i + 5} className="mx-auto mb-5 w-44" />
              <p className="text-lg font-medium">{b.name}</p>
              <p className="mt-3 text-sm text-muted-foreground">{b.criteria}</p>
            </div>
          ))}
        </div>
        <h2 className="mb-6 mt-16 text-2xl font-semibold">Recruit badges</h2>
        <div className="grid gap-4 md:grid-cols-3 lg:grid-cols-3">
          {recruitBadges.map((b, i) => (
            <div key={b.name} className="panel-ai p-7">
              <BadgeArt variant={i} className="mx-auto mb-5 w-44" />
              <p className="text-lg font-medium">{b.name}</p>
              <p className="mt-4 font-mono text-sm text-muted-foreground">
                {b.count.toLocaleString()} direct active stakers
              </p>
            </div>
          ))}
        </div>
      </Section>
    </>
  );
}

import { createFileRoute, redirect } from "@tanstack/react-router";
import { meta } from "@/components/site/SiteShell";

export const Route = createFileRoute("/_authenticated/leaderboard")({
  beforeLoad: () => { throw redirect({ to: "/console/leaderboard" }); },
  head: () => meta("Community leaderboard", "Open your Bitkern AI community recognition leaderboard."),
});
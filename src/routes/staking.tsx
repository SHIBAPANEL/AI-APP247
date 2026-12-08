import { createFileRoute, Outlet } from "@tanstack/react-router";
import { meta } from "@/components/site/SiteShell";

export const Route = createFileRoute("/staking")({ head: () => meta("Staking Infrastructure", "Explore Bitkern AI staking infrastructure, bot plans and reward modes."), component: () => <Outlet /> });

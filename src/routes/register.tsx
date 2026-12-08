import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { meta } from "@/components/site/SiteShell";
import { AccessForm } from "@/components/site/AccessForm";
import { useAuthSession } from "@/lib/auth";

export const Route = createFileRoute("/register")({
  validateSearch: (search: Record<string, unknown>): { ref: string } => ({
    ref: typeof search["ref"] === "string" ? String(search["ref"]).trim().replace(/^@/, "").slice(0, 20) : "",
  }),
  head: () => meta("Create your account", "Join BITKERN AI for AI-assisted staking on verified Proof of Stake networks."),
  component: Register,
});

function Register() {
  const { ref } = Route.useSearch();
  const { session } = useAuthSession();
  const navigate = useNavigate();

  useEffect(() => {
    if (session) void navigate({ to: "/console", replace: true });
  }, [session, navigate]);

  return <AccessForm mode="register" refUsername={ref} />;
}

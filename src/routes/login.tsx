import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { meta } from "@/components/site/SiteShell";
import { AccessForm } from "@/components/site/AccessForm";
import { useAuthSession } from "@/lib/auth";

export const Route = createFileRoute("/login")({
  head: () => meta("Sign In", "Sign in to your BITKERN AI member console."),
  component: Login,
});

function Login() {
  const { session } = useAuthSession();
  const navigate = useNavigate();

  useEffect(() => {
    if (session) void navigate({ to: "/console", replace: true });
  }, [session, navigate]);

  return <AccessForm mode="login" />;
}

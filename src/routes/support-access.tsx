import { createFileRoute, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";

// Capture support metadata before the Supabase client is first initialized.
// sessionStorage is isolated to this tab, leaving the administrator's tab untouched.
if (typeof window !== "undefined") {
  const params = new URLSearchParams(window.location.search);
  const sessionId = params.get("session_id");
  const expiresAt = params.get("expires_at");
  if (sessionId && expiresAt) {
    try { window.sessionStorage.setItem("bitkern.support_session", JSON.stringify({ id: sessionId, expiresAt })); } catch { /* handled by the route guard */ }
  }
}

export const Route = createFileRoute("/support-access")({
  ssr: false,
  beforeLoad: async () => {
    const params = new URLSearchParams(window.location.search);
    const sessionId = params.get("session_id");
    const expiresAt = params.get("expires_at");
    const tokenHash = params.get("token_hash");
    if (!sessionId || !expiresAt || !tokenHash || Date.parse(expiresAt) <= Date.now()) {
      window.sessionStorage.removeItem("bitkern.support_session");
      throw redirect({ to: "/login" });
    }
    const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: "magiclink" });
    if (error) {
      window.sessionStorage.removeItem("bitkern.support_session");
      throw redirect({ to: "/login" });
    }
    window.history.replaceState({}, "", "/support-access");
    throw redirect({ to: "/console" });
  },
  component: () => <div className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">Opening secure member support session…</div>,
});

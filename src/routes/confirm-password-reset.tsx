import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { meta } from "@/components/site/SiteShell";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/confirm-password-reset")({
  head: () => meta("Confirm password reset", "Confirm your password reset request securely."),
  component: ConfirmPasswordReset,
});

function ConfirmPasswordReset() {
  const navigate = useNavigate();
  const [tokenHash, setTokenHash] = useState("");
  const [checking, setChecking] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    const url = new URL(window.location.href);
    const hash = url.searchParams.get("token_hash") || "";
    const type = url.searchParams.get("type");
    const providerError =
      url.searchParams.get("error_description") || url.searchParams.get("error");

    if (providerError) {
      setMessage(providerError.replace(/\+/g, " "));
    } else if (!hash || type !== "recovery") {
      setMessage("This password reset link is incomplete. Request a new reset email.");
    } else {
      // Do not verify here. Email security scanners often open links automatically.
      // Verification happens only after the member presses the confirmation button.
      setTokenHash(hash);
    }
    setChecking(false);

    // Keep the one-time token available in component state, not in browser history.
    window.history.replaceState({}, document.title, url.pathname);
  }, []);

  async function confirmLink() {
    if (!tokenHash || busy) return;
    setBusy(true);
    setMessage("");
    const { data, error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type: "recovery",
    });
    setBusy(false);

    if (error || !data.session) {
      setTokenHash("");
      setMessage(
        error?.message ||
          "This password reset link is invalid or has expired. Request a new reset email.",
      );
      return;
    }

    setTokenHash("");
    await navigate({
      to: "/reset-password",
      search: { recovery: "verified" } as never,
      replace: true,
    });
  }

  if (checking) {
    return <p className="mx-auto max-w-md px-6 py-24 text-sm text-muted-foreground">Checking your reset request…</p>;
  }

  return (
    <section className="mx-auto max-w-md space-y-5 px-6 py-24">
      <h1 className="text-2xl font-semibold">Confirm your password reset</h1>
      {tokenHash ? (
        <>
          <p className="text-sm text-muted-foreground">
            Press the button below to verify this request and continue to choose a new password.
          </p>
          <Button className="h-11 w-full" disabled={busy} onClick={confirmLink}>
            {busy ? "Verifying…" : "Continue to reset password"}
          </Button>
        </>
      ) : (
        <p className="text-sm text-muted-foreground">
          {message || "This password reset link cannot be used. Request a new reset email."}
        </p>
      )}
      {message && tokenHash && (
        <p role="status" className="text-sm text-destructive">{message}</p>
      )}
      <Button asChild variant="outline" className="h-11 w-full">
        <a href="/login">Back to sign in</a>
      </Button>
    </section>
  );
}

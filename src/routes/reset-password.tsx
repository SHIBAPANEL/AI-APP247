import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowRight, Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { accessService } from "@/lib/platform";
import { meta } from "@/components/site/SiteShell";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/reset-password")({
  head: () => meta("Choose a new password", "Set a new password for your Bitkern AI member account."),
  component: ResetPassword,
});

function ResetPassword() {
  const navigate = useNavigate();
  const recoveryCheckStarted = useRef(false);
  const [ready, setReady] = useState(false);
  const [checking, setChecking] = useState(true);
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [pendingTokenHash, setPendingTokenHash] = useState("");
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    if (recoveryCheckStarted.current) return;
    recoveryCheckStarted.current = true;
    let cancelled = false;

    async function establishRecoverySession() {
      const url = new URL(window.location.href);
      const query = url.searchParams;
      const hash = new URLSearchParams(url.hash.replace(/^#/, ""));
      const providerError =
        query.get("error_description") ||
        query.get("error") ||
        hash.get("error_description") ||
        hash.get("error");

      if (providerError) {
        if (!cancelled) {
          setMessage(providerError.replace(/\+/g, " "));
          setChecking(false);
        }
        return;
      }

      const code = query.get("code");
      const tokenHash = query.get("token_hash");
      const recoveryType = query.get("type") || hash.get("type");
      // A direct token_hash link is intentionally not verified on page load.
      // Email security scanners can open links automatically; wait for the
      // member to press Continue before consuming this one-time recovery token.
      if (tokenHash && recoveryType === "recovery") {
        if (!cancelled) {
          setPendingTokenHash(tokenHash);
          window.history.replaceState({}, document.title, url.pathname);
          setChecking(false);
        }
        return;
      }

      let recoveryLink = Boolean(code) || recoveryType === "recovery" || query.get("recovery") === "verified";
      let session = null;
      let authError: { message: string } | null = null;

      // Supabase may deliver a PKCE authorization code in the query string.
      if (code) {
        const result = await supabase.auth.exchangeCodeForSession(code);
        session = result.data.session;
        authError = result.error;
      } else {
        // The implicit flow returns access_token and refresh_token in the URL
        // fragment. Supabase normally consumes these during client startup;
        // explicitly establish the session if startup has not done so yet.
        const current = await supabase.auth.getSession();
        session = current.data.session;
        authError = current.error;

        const accessToken = hash.get("access_token");
        const refreshToken = hash.get("refresh_token");
        if (!session && recoveryType === "recovery" && accessToken && refreshToken) {
          const result = await supabase.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken,
          });
          session = result.data.session;
          authError = result.error;
        }
      }

      if (cancelled) return;

      if (authError || !session || !recoveryLink) {
        setMessage(
          authError?.message ||
            "This password reset link is invalid or has expired. Request a new reset link and open the newest email.",
        );
        setReady(false);
        setChecking(false);
        return;
      }

      // Remove one-time credentials from the address bar after the session is
      // safely established. The recovery session remains in Supabase storage.
      window.history.replaceState({}, document.title, url.pathname);
      setReady(true);
      setChecking(false);
    }

    void establishRecoverySession().catch((error: unknown) => {
      if (cancelled) return;
      setMessage(
        error instanceof Error
          ? error.message
          : "We couldn't verify this reset link. Request a new one and try again.",
      );
      setReady(false);
      setChecking(false);
    });

    return () => {
      cancelled = true;
    };
  }, []);

  async function confirmRecoveryLink() {
    if (!pendingTokenHash || confirming) return;
    setConfirming(true);
    setMessage("");
    const { data, error } = await supabase.auth.verifyOtp({
      token_hash: pendingTokenHash,
      type: "recovery",
    });
    setConfirming(false);

    if (error || !data.session) {
      setPendingTokenHash("");
      setMessage(
        error?.message ||
          "This password reset link is invalid or has expired. Request a new reset email.",
      );
      return;
    }

    setPendingTokenHash("");
    setReady(true);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const password = String(values.get("password") ?? "");
    if (password !== String(values.get("confirm") ?? "")) {
      setMessage("The two passwords don't match.");
      return;
    }
    setBusy(true);
    setMessage("");
    const result = await accessService.updatePassword(password);
    setBusy(false);
    if (result.status === "signed_in") {
      await navigate({ to: "/console", replace: true });
      return;
    }
    setMessage(result.status === "unavailable" ? result.message : "We couldn't update your password. Please try again.");
  }

  if (checking) {
    return <p className="mx-auto max-w-md px-6 py-24 text-sm text-muted-foreground">Checking your reset link…</p>;
  }

  if (pendingTokenHash) {
    return (
      <section className="mx-auto max-w-md space-y-5 px-6 py-24">
        <h1 className="text-2xl font-semibold">Confirm your password reset</h1>
        <p className="text-sm text-muted-foreground">
          Press Continue to verify your request and choose a new password. This extra step helps protect your reset link from automatic email security scans.
        </p>
        <Button className="h-11 w-full" disabled={confirming} onClick={confirmRecoveryLink}>
          {confirming ? "Verifying…" : "Continue to reset password"}
        </Button>
        {message && <p role="status" className="text-sm text-destructive">{message}</p>}
        <Button asChild variant="outline" className="h-11 w-full">
          <a href="/login">Back to sign in</a>
        </Button>
      </section>
    );
  }

  if (!ready) {
    return (
      <div className="mx-auto max-w-md space-y-4 px-6 py-24">
        <h1 className="text-2xl font-semibold">This link can't be used</h1>
        <p className="text-sm text-muted-foreground">
          {message || "For your security, reset links only work once and expire quickly. Request a fresh one from the sign-in page."}
        </p>
        <Button asChild className="h-11">
          <a href="/login">Back to sign in</a>
        </Button>
      </div>
    );
  }

  return (
    <section className="mx-auto max-w-md px-6 py-20">
      <h1 className="text-3xl font-semibold tracking-tight">Choose a new password</h1>
      <p className="mt-2 text-sm text-muted-foreground">Pick something you haven't used on this account before.</p>
      <form onSubmit={submit} className="mt-8 space-y-5">
        <div className="space-y-2">
          <Label htmlFor="password">New password</Label>
          <div className="relative">
            <Input
              id="password"
              name="password"
              type={visible ? "text" : "password"}
              required
              minLength={8}
              autoComplete="new-password"
              className="h-11 pr-12"
            />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="absolute right-1 top-1"
              aria-label={visible ? "Hide password" : "Show password"}
              onClick={() => setVisible(!visible)}
            >
              {visible ? <EyeOff /> : <Eye />}
            </Button>
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor="confirm">Confirm new password</Label>
          <Input id="confirm" name="confirm" type={visible ? "text" : "password"} required minLength={8} autoComplete="new-password" className="h-11" />
        </div>
        <Button className="h-11 w-full" disabled={busy} type="submit">
          {busy ? "Saving…" : "Save new password"}
          <ArrowRight />
        </Button>
        {message && (
          <p role="status" className="border-l-2 border-warning pl-3 text-sm text-muted-foreground">
            {message}
          </p>
        )}
      </form>
    </section>
  );
}

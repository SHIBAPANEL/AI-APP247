import { Link, Outlet, createFileRoute, redirect, useNavigate, useRouterState } from "@tanstack/react-router";
import { useSuspenseQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { consoleOptions } from "@/lib/console";
import { joinUnderReferral } from "@/lib/console.functions";
import { validateMemberSupportSession, endMemberSupportFromTab } from "@/lib/admin.functions";
import { ConsoleShell } from "@/components/console/ConsoleShell";
import { AdminShell } from "@/components/console/AdminShell";
import { personalBadges } from "@/lib/recognition";
import { AppLoader } from "@/components/AppLoader";
import { SupportButton } from "@/components/console/SupportButton";

export const Route = createFileRoute("/_authenticated")({
  // The session lives in browser storage, so this gate only runs on the client.
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/login" });
  },
  loader: ({ context }) => context.queryClient.ensureQueryData(consoleOptions),
  component: MemberLayout,
  pendingComponent: AppLoader,
  errorComponent: ConsoleError,
  notFoundComponent: () => <p className="p-6 text-muted-foreground">Page not found.</p>,
});

function ConsoleError({ error }: { error: unknown }) {
  const message = error instanceof Error ? error.message : "";
  const staleSession = /unauthorized|invalid token|jwt|session/i.test(message);

  // A token issued by another backend (or an expired one) can never become
  // valid again — clear it so the next sign-in starts clean.
  useEffect(() => {
    if (staleSession) void supabase.auth.signOut();
  }, [staleSession]);

  return (
    <div role="alert" className="mx-auto max-w-2xl space-y-4 px-6 py-16 text-sm text-muted-foreground">
      <p>
        {staleSession
          ? "Your sign-in session is no longer valid on this site. Please sign in again."
          : message || "Your member area didn't load. Please try again."}
      </p>
      <Link to="/login" className="btn-pill inline-flex justify-center">
        Go to sign in
      </Link>
    </div>
  );
}

function SupportSessionGuard() {
  const validate = useServerFn(validateMemberSupportSession);
  const endSupport = useServerFn(endMemberSupportFromTab);
  const navigate = useNavigate();
  const [expiresAt, setExpiresAt] = useState<string | null>(null);

  useEffect(() => {
    let stopped = false;
    let interval: ReturnType<typeof setInterval> | undefined;
    let session: { id: string; expiresAt: string } | null = null;
    try {
      const raw = window.sessionStorage.getItem("bitkern.support_session");
      if (raw) session = JSON.parse(raw) as { id: string; expiresAt: string };
    } catch { /* Ignore invalid tab-scoped support metadata. */ }
    if (!session?.id || !session.expiresAt) return;

    setExpiresAt(session.expiresAt);
    const closeSession = async () => {
      if (stopped) return;
      stopped = true;
      if (interval) clearInterval(interval);
      window.sessionStorage.removeItem("bitkern.support_session");
      await supabase.auth.signOut();
      await navigate({ to: "/login", replace: true });
    };
    const check = async () => {
      if (Date.parse(session!.expiresAt) <= Date.now()) { await closeSession(); return; }
      try {
        const result = await validate({ data: { sessionId: session!.id } });
        if (!result.active) await closeSession();
      } catch {
        // A failed validation must not silently extend the support session.
        await closeSession();
      }
    };
    void check();
    interval = setInterval(() => { void check(); }, 15000);
    return () => { stopped = true; if (interval) clearInterval(interval); };
  }, [validate, navigate]);

  if (!expiresAt) return null;
  return (
    <div className="sticky top-0 z-50 flex flex-wrap items-center justify-between gap-3 border-b border-amber-500/30 bg-amber-500/10 px-4 py-2 text-xs text-foreground">
      <span>BITKERN support session active · Expires {new Date(expiresAt).toLocaleTimeString()}</span>
      <button
        type="button"
        className="rounded-md border border-current/30 px-3 py-1 font-medium hover:bg-background/60"
        onClick={async () => {
          let id = "";
          try { id = (JSON.parse(window.sessionStorage.getItem("bitkern.support_session") ?? "{}") as { id?: string }).id ?? ""; } catch { /* no-op */ }
          if (id) await endSupport({ data: { sessionId: id } }).catch(() => undefined);
          window.sessionStorage.removeItem("bitkern.support_session");
          await supabase.auth.signOut();
          await navigate({ to: "/login", replace: true });
        }}
      >
        End support
      </button>
    </div>
  );
}

function MemberLayout() {
  const { data } = useSuspenseQuery(consoleOptions);
  const queryClient = useQueryClient();
  const join = useServerFn(joinUnderReferral);
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  // An invitation code entered at sign-up is applied once an account exists.
  useEffect(() => {
    const code = localStorage.getItem("bitkern.pending_ref");
    if (!code || data.profile.referredBy) return;
    localStorage.removeItem("bitkern.pending_ref");
    void join({ data: { code } }).then((result) => {
      if (result.joined) queryClient.invalidateQueries({ queryKey: ["member-console"] });
    });
  }, [data.profile.referredBy, join, queryClient]);

  // The operations area runs in its own shell, separate from the member console.
  if (pathname.startsWith("/admin")) {
    return (
      <AdminShell name={data.profile.displayName} username={data.profile.username}>
        <Outlet />
        <SupportButton />
      </AdminShell>
    );
  }

  return (
    <ConsoleShell name={data.profile.displayName} username={data.profile.username} roles={data.roles} isAdmin={data.isAdmin} badges={personalBadges(data.badges, data.profile.joinedAt)}>
      <SupportSessionGuard />
      <Outlet />
      <SupportButton />
    </ConsoleShell>
  );
}

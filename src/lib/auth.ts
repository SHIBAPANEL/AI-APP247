import { useSyncExternalStore } from "react";
import { useNavigate, useRouter } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Session } from "@supabase/supabase-js";

type AuthState = { session: Session | null; ready: boolean };

const EMPTY: AuthState = { session: null, ready: false };

let state: AuthState = EMPTY;
const listeners = new Set<() => void>();

function publish(next: AuthState) {
  state = next;
  for (const listener of listeners) listener();
}

/** Fed by the single onAuthStateChange listener registered in the root route. */
export function setSessionFromAuth(session: Session | null) {
  publish({ session, ready: true });
}

export function markSessionReady(session: Session | null) {
  publish({ session, ready: true });
}

let primed = false;

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (!primed) {
    primed = true;
    void supabase.auth.getSession().then(({ data }) => markSessionReady(data.session));
  }
  return () => {
    listeners.delete(listener);
  };
}

export function useAuthSession() {
  return useSyncExternalStore(subscribe, () => state, () => EMPTY);
}

/** Sign out in the order that keeps cached member data from leaking back in. */
export function useSignOut() {
  const navigate = useNavigate();
  const router = useRouter();
  const queryClient = useQueryClient();

  return async () => {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    navigate({ to: "/login", replace: true });
    router.invalidate();
  };
}

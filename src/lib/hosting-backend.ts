// Only defined by the independent hosting build (vite.vercel.config.ts).
declare const __HOSTING_BACKEND__: { url: string | null; publishableKey: string | null } | undefined;

type Env = { SUPABASE_URL?: string; SUPABASE_PUBLISHABLE_KEY?: string };
type Backend = { url: string | null; publishableKey: string | null } | undefined;

/**
 * Make the server verify sign-ins against the same backend the browser signs
 * into. Returns true when a runtime value had to be corrected.
 */
export function applyHostingBackend(env: Env, backend: Backend): boolean {
  if (!backend?.url || !backend.publishableKey) return false;
  const corrected =
    (env.SUPABASE_URL !== undefined && env.SUPABASE_URL !== backend.url) ||
    (env.SUPABASE_PUBLISHABLE_KEY !== undefined && env.SUPABASE_PUBLISHABLE_KEY !== backend.publishableKey);
  env.SUPABASE_URL = backend.url;
  env.SUPABASE_PUBLISHABLE_KEY = backend.publishableKey;
  return corrected;
}

export function pinHostingBackend() {
  if (typeof __HOSTING_BACKEND__ === "undefined" || typeof process === "undefined") return;
  if (applyHostingBackend(process.env as Env, __HOSTING_BACKEND__)) {
    console.warn(
      "[hosting] SUPABASE_URL / SUPABASE_PUBLISHABLE_KEY in the hosting settings did not match the backend this build was made for; using the build's backend.",
    );
  }
}

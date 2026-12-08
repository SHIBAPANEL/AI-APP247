import { queryOptions } from "@tanstack/react-query";
import { readCatalog } from "./catalog.functions";
import { supabase } from "@/integrations/supabase/client";
import type { Plan } from "./site-data";
import { signupDetails } from "./account-setup";

// Replace this catalog reader with a verified public service when connected.
export const catalogOptions = queryOptions({
  queryKey: ["public-catalog"],
  queryFn: () => readCatalog(),
  staleTime: 60_000,
});

export type AccessRequest = { name: string; email: string };
export type SignInRequest = { email: string; password: string };
export type SignUpRequest = { name: string; username: string; email: string; password: string; phone: string; country: string; referralUsername?: string };

export type AccessResult =
  | { status: "signed_in" }
  | { status: "confirm_email"; email: string }
  | { status: "sent" }
  | { status: "unavailable"; message: string };

// One plain sentence for any outcome that didn't move the member forward.
export const accessMessage = (result: AccessResult) =>
  result.status === "unavailable"
    ? result.message
    : "We couldn't continue right now. Please try again.";

// Auth errors arrive with provider wording; members need plain sentences.
function friendly(error: { message?: string } | null): string {
  const raw = error?.message ?? "";
  if (/invalid login credentials/i.test(raw))
    return "That email and password combination isn't recognised.";
  if (/already registered|already exists/i.test(raw))
    return "An account already uses this email. Try signing in instead.";
  if (/rate limit|too many requests/i.test(raw))
    return "Too many attempts for now. Please wait a minute and try again.";
  if (/password/i.test(raw)) return "Please choose a stronger password — at least 8 characters.";
  if (/database error/i.test(raw))
    return "We couldn't finish creating the account. Please try again in a moment.";
  if (/email/i.test(raw)) return "Please check the email address and try again.";
  return "We couldn't continue right now. Please try again.";
}

function origin(): string {
  return typeof window === "undefined" ? "" : window.location.origin;
}

export const accessService = {
  async signIn(input: SignInRequest): Promise<AccessResult> {
    const email = input.email.trim().toLowerCase();
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password: input.password,
    });
    if (error) return { status: "unavailable", message: friendly(error) };
    return data.session
      ? { status: "signed_in" }
      : { status: "unavailable", message: friendly(null) };
  },

  async signUp(input: SignUpRequest): Promise<AccessResult> {
    const email = input.email.trim().toLowerCase();
    const { data, error } = await supabase.auth.signUp({
      email,
      password: input.password,
      options: {
        data: { ...signupDetails(input), phone: input.phone.trim(), country: input.country.trim() },
        emailRedirectTo: origin(),
      },
    });
    if (error) return { status: "unavailable", message: friendly(error) };
    // Confirmation is on, so a new account has no session until the link is clicked.
    return data.session ? { status: "signed_in" } : { status: "confirm_email", email };
  },

  async requestPasswordReset(email: string): Promise<AccessResult> {
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
      redirectTo: `${origin()}/reset-password`,
    });
    if (error) return { status: "unavailable", message: friendly(error) };
    return { status: "sent" };
  },

  async updatePassword(password: string): Promise<AccessResult> {
    const { error } = await supabase.auth.updateUser({ password });
    if (error) return { status: "unavailable", message: friendly(error) };
    return { status: "signed_in" };
  },

  async requestInvitation(_input: AccessRequest): Promise<AccessResult> {
    return {
      status: "unavailable",
      message: "Invitation requests are not open yet. Your details have not been saved.",
    };
  },
};

// Manual deposits have their own authenticated workflow and database gates.
// This flag remains false for staking and withdrawal integrations.
export const financialOperationsEnabled = false;

// A position can only be opened against a plan whose terms are approved.
// Draft or suspended plans must never unlock the staking action.
export const stakingOpen = (plans: Pick<Plan, "status">[]) =>
  plans.some((p) => p.status === "Active");

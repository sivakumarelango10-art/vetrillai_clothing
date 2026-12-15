import type { UserProfile } from "@/types";

/*
 * Auth service — the single entry point the UI uses for authentication.
 *
 * Supabase Auth is not connected yet, so every call returns a clear
 * `not_configured` result instead of pretending to sign the user in.
 * Next phase: replace the bodies with @supabase/ssr calls
 *   signIn  -> supabase.auth.signInWithPassword({ email, password })
 *   signUp  -> supabase.auth.signUp({ email, password, options: { data: { first_name, last_name, phone } } })
 *   reset   -> supabase.auth.resetPasswordForEmail(email, { redirectTo: `${SITE_URL}/reset-password` })
 *   update  -> supabase.auth.updateUser({ password })
 * and set NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY.
 */

export const AUTH_CONFIGURED = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

export type AuthError = { ok: false; code: "not_configured" | "invalid_credentials" | "unknown"; error: string };
export type AuthResult = { ok: true; user: UserProfile } | AuthError;
export type AuthAck = { ok: true } | AuthError;

const NOT_CONFIGURED: AuthError = {
  ok: false,
  code: "not_configured",
  error: "Customer accounts are launching soon. Secure sign-in will open as soon as it's connected — your bag and wishlist are saved on this device meanwhile.",
};

const settle = () => new Promise((r) => setTimeout(r, 600));

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export async function signIn(email: string, password: string): Promise<AuthResult> {
  await settle();
  return NOT_CONFIGURED;
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export async function signUp(data: { firstName: string; lastName: string; email: string; phone?: string; password: string }): Promise<AuthResult> {
  await settle();
  return NOT_CONFIGURED;
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export async function requestPasswordReset(email: string): Promise<AuthAck> {
  await settle();
  return NOT_CONFIGURED;
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export async function updatePassword(password: string): Promise<AuthAck> {
  await settle();
  return NOT_CONFIGURED;
}

/** Sample profile used only by the clearly-labelled "preview account area" action. */
export const DEMO_PROFILE: UserProfile = {
  id: "demo-preview",
  firstName: "Aishwarya",
  lastName: "Raman",
  email: "preview@example.com",
  phone: "9840012345",
};

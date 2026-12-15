import type { UserProfile } from "@/types";

/*
 * Auth service — mock implementation shaped like Supabase Auth.
 * Next phase: replace with @supabase/ssr
 *   signIn  -> supabase.auth.signInWithPassword({ email, password })
 *   signUp  -> supabase.auth.signUp({ email, password, options: { data } })
 *   reset   -> supabase.auth.resetPasswordForEmail(email, { redirectTo })
 *   signOut -> supabase.auth.signOut()
 * No credentials are stored by this mock — only a demo profile.
 */

const wait = (ms = 900) => new Promise((r) => setTimeout(r, ms));

export type AuthResult = { ok: true; user: UserProfile } | { ok: false; error: string };

export async function signIn(email: string, password: string): Promise<AuthResult> {
  await wait();
  if (password.toLowerCase() === "wrongpassword") return { ok: false, error: "Email or password is incorrect." };
  const name = email.split("@")[0].replace(/[^a-z]/gi, " ").trim() || "Guest";
  return {
    ok: true,
    user: { id: "user-demo", firstName: capitalise(name.split(" ")[0]), lastName: "", email, phone: "" },
  };
}

export async function signUp(data: { firstName: string; lastName: string; email: string; phone?: string }): Promise<AuthResult> {
  await wait(1100);
  return { ok: true, user: { id: "user-demo", ...data, phone: data.phone ?? "" } };
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export async function requestPasswordReset(_email: string) {
  await wait();
  return { ok: true as const };
}

function capitalise(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

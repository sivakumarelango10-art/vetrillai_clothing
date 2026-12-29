"use server";

import { draftMode } from "next/headers";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { z } from "zod";
import { landingPath, safePath } from "@/lib/safe-path";
import { emailField, loginSchema, passwordField, registerSchema } from "@/lib/schemas";
import { isSupabaseConfigured } from "@/utils/supabase/config";
import { createClient } from "@/utils/supabase/server";
import { authClient, completeSignIn } from "../auth";
import { logError } from "../log";
import { siteOrigin } from "../origin";
import { rateLimit } from "../rate-limit";
import { action } from "../result";
import { requireUser, UserError } from "../session";

const ready = () => {
  if (!isSupabaseConfigured) throw new UserError("Sign-in isn't configured on this server yet.");
};
const nextField = z.string().max(500).optional();
const callback = async (next: string) => `${await siteOrigin()}/auth/callback?next=${encodeURIComponent(next)}`;

type SupabaseAuthError = { code?: string; status?: number; message: string };

/** Problems on the auth service's side. Anything that says whether an account exists is handled by the caller. */
function authProblem(error: SupabaseAuthError, what: string): UserError {
  if (error.code === "over_email_send_rate_limit") return new UserError("Too many emails were requested. Please wait a few minutes and try again.");
  if (error.status === 429) return new UserError("Too many attempts. Please wait a few minutes and try again.");
  if (error.code === "weak_password") return new UserError("That password is too easy to guess. Please choose another.");
  if (error.code === "same_password") return new UserError("Choose a password you haven't used here before.");
  after(() => logError({ source: "auth", route: what, status: 502, code: "BAD_GATEWAY", error: `${error.code ?? ""} ${error.status ?? ""} ${error.message}` }));
  return new UserError("We couldn't complete that just now. Please try again in a moment.");
}

export async function signInAction(input: { email: string; password: string; next?: string }) {
  return action<{ redirectTo: string } | { unconfirmed: true }>("signIn", async () => {
    ready();
    const { email, password } = loginSchema.parse(input);
    await rateLimit("login", email);
    const { data, error } = await (await authClient()).auth.signInWithPassword({ email, password });
    if (error?.code === "email_not_confirmed") return { unconfirmed: true };
    if (error?.code === "user_banned") throw new UserError("This account has been suspended. Please contact us if you think this is a mistake.");
    if (error?.code === "invalid_credentials") after(() => logError({ source: "auth", route: "signIn", status: 401, code: "INVALID_CREDENTIALS" }));
    if (error?.code === "invalid_credentials") throw new UserError("Email or password is incorrect.");
    if (error) throw authProblem(error, "sign in");
    return { redirectTo: landingPath(await completeSignIn(data.user), nextField.parse(input.next)) };
  });
}

export async function signUpAction(input: z.input<typeof registerSchema> & { next?: string }) {
  return action<{ redirectTo: string } | { checkEmail: true }>("signUp", async () => {
    ready();
    const v = registerSchema.parse(input);
    await rateLimit("register", v.email);
    // Empty means "wherever this role starts".
    const next = safePath(nextField.parse(input.next), "");
    // Name and phone are details only. The database always creates the profile with the role "user".
    const { data, error } = await (await authClient()).auth.signUp({ email: v.email, password: v.password, options: { emailRedirectTo: await callback(next), data: { full_name: v.fullName, phone: v.phone } } });
    // Same answer whether or not the address already has an account.
    if (error?.code === "user_already_exists" || error?.code === "email_exists") return { checkEmail: true };
    if (error) throw authProblem(error, "sign up");
    if (data.session && data.user) return { redirectTo: landingPath(await completeSignIn(data.user), next) };
    return { checkEmail: true };
  });
}

export async function resendConfirmationAction(address: string, next?: string) {
  return action("resendConfirmation", async () => {
    ready();
    const email = emailField.parse(address);
    await rateLimit("password_reset", email);
    const { error } = await (await authClient()).auth.resend({ type: "signup", email, options: { emailRedirectTo: await callback(safePath(nextField.parse(next), "")) } });
    if (error) throw authProblem(error, "resend confirmation");
  });
}

/** `next`: the page to go on to once the new password is set. */
export async function requestPasswordResetAction(address: string, next?: string) {
  return action("requestPasswordReset", async () => {
    ready();
    const email = emailField.parse(address);
    await rateLimit("password_reset", email);
    const onward = safePath(nextField.parse(next), "");
    const { error } = await (await authClient()).auth.resetPasswordForEmail(email, { redirectTo: await callback(`/reset-password${onward && `?next=${encodeURIComponent(onward)}`}`) });
    if (error) throw authProblem(error, "password reset");
  });
}

/** From the emailed link: the recovery session itself is the proof. */
export async function resetPasswordAction(password: string, goOnTo?: string) {
  return action<{ redirectTo: string }>("resetPassword", async () => {
    ready();
    const next = passwordField.parse(password);
    const user = await requireUser().catch(() => {
      throw new UserError("This reset link has expired. Please request a new one.");
    });
    await rateLimit("password_reset", user.id);
    const supabase = await createClient();
    const { data } = await supabase.auth.getClaims();
    const fromEmail = (data?.claims.amr ?? []).some((m) => ["recovery", "otp", "magiclink"].includes(typeof m === "string" ? m : m.method));
    if (!fromEmail) throw new UserError("Open the link in your reset email first, or change your password in account settings.");
    const { error } = await supabase.auth.updateUser({ password: next });
    if (error) throw authProblem(error, "reset password");
    await supabase.auth.signOut({ scope: "others" });
    return { redirectTo: landingPath(user.role, nextField.parse(goOnTo)) };
  });
}

export async function changePasswordAction(current: string, password: string) {
  return action("changePassword", async () => {
    ready();
    const next = passwordField.parse(password);
    const user = await requireUser();
    await rateLimit("login", user.email);
    const { error: wrong } = await (await authClient()).auth.signInWithPassword({ email: user.email, password: z.string().min(1, "Enter your current password").max(200).parse(current) });
    if (wrong?.code === "invalid_credentials") throw new UserError("Your current password is incorrect. If you sign in with Google, use “Forgot password” to set one.");
    if (wrong) throw authProblem(wrong, "check password");
    const supabase = await createClient();
    const { error } = await supabase.auth.updateUser({ password: next });
    if (error) throw authProblem(error, "change password");
    await supabase.auth.signOut({ scope: "others" });
  });
}

/** Starts Google sign-in. The visitor continues at the returned address and comes back to /auth/callback. */
export async function startGoogleAction(next?: string) {
  return action<{ url: string }>("startGoogle", async () => {
    ready();
    await rateLimit("oauth");
    const { data, error } = await (await createClient()).auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: await callback(safePath(nextField.parse(next), "")), skipBrowserRedirect: true, queryParams: { prompt: "select_account" } },
    });
    if (error || !data.url) throw authProblem(error ?? { message: "no url" }, "google");
    return { url: data.url };
  });
}

export async function signOutAction() {
  if (isSupabaseConfigured) await (await createClient()).auth.signOut({ scope: "local" });
  (await draftMode()).disable();
  redirect("/");
}

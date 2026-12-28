import "server-only";
import { createServerClient } from "@supabase/ssr";
import type { User } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import type { Role } from "@/types";
import { getSupabaseConfig } from "@/utils/supabase/config";
import { createClient } from "@/utils/supabase/server";
import { must, serverDb } from "./db";
import { clientIp } from "./rate-limit";
import { UserError } from "./session";

/**
 * Client for sign-in, sign-up and recovery calls only. Those run on our server, so Supabase would count
 * every visitor as one address. With the secret key it accepts the visitor's address instead, once
 * "IP address forwarding" is on for the project. Never use this client to read data.
 */
export async function authClient() {
  const secret = process.env.SUPABASE_SECRET_KEY ?? "";
  if (!secret.startsWith("sb_secret_")) return createClient();
  const store = await cookies();
  return createServerClient(getSupabaseConfig().url, secret, {
    global: { headers: { "sb-forwarded-for": await clientIp() } },
    cookies: { getAll: () => store.getAll(), setAll: (list) => list.forEach(({ name, value, options }) => store.set(name, value, options)) },
  });
}

/**
 * Runs after every successful sign-in: makes the configured owner the first administrator
 * (once, verified email only) and reads the role and status from the database.
 */
export async function completeSignIn(user: User): Promise<Role> {
  const owner = process.env.ADMIN_BOOTSTRAP_EMAIL?.trim().toLowerCase();
  if (owner && user.email_confirmed_at && user.email?.toLowerCase() === owner) {
    const { error } = await serverDb().rpc("bootstrap_admin", { p_user: user.id, p_email: owner });
    if (error) throw new Error(`bootstrap_admin: ${error.message}`);
  }
  const profile = must(await serverDb().from("profiles").select("role, account_status").eq("id", user.id).maybeSingle(), "profile");
  if (!profile || profile.account_status !== "active") {
    await (await createClient()).auth.signOut({ scope: "local" });
    throw new UserError("This account has been suspended. Please contact us if you think this is a mistake.");
  }
  return profile.role === "admin" || profile.role === "developer" ? profile.role : "user";
}

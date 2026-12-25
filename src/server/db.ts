import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/*
 * Database client with the secret key. It bypasses RLS, so only call it after the
 * caller has been checked (requireUser / requireAdmin) or for server-owned work such as webhooks.
 */

let client: SupabaseClient | null = null;

const url = () => process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
const secret = () => process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;

export const dbConfigured = () => Boolean(url() && secret());

export function serverDb(): SupabaseClient {
  if (client) return client;
  const [u, k] = [url(), secret()];
  if (!u || !k) throw new Error("SUPABASE_URL and SUPABASE_SECRET_KEY are not set on this server.");
  client = createClient(u, k, {
    auth: { persistSession: false, autoRefreshToken: false },
    // Never let Next.js cache a database answer, and don't hang a request on a slow database.
    global: { fetch: (input, init) => fetch(input, { ...init, cache: "no-store", signal: init?.signal ?? AbortSignal.timeout(15_000) }) },
  });
  return client;
}

/** Unwraps a Supabase result. The database message goes to the log, never to the visitor. */
export function must<T>(res: { data: T; error: { message: string } | null }, what: string): NonNullable<T> {
  if (res.error) throw new Error(`${what}: ${res.error.message}`);
  return res.data as NonNullable<T>;
}

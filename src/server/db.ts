import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/*
 * Database client with the secret key. It bypasses RLS, so only call it after the
 * caller has been checked (requireUser / requireAdmin) or for server-owned work such as webhooks.
 */

let client: SupabaseClient | null = null;

/** The one place these settings are read, so every part of the server agrees on whether Supabase is connected. */
export const supabaseUrl = () => process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
export const supabaseSecret = () => process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;

export const dbConfigured = () => Boolean(supabaseUrl() && supabaseSecret());

export function serverDb(): SupabaseClient {
  if (client) return client;
  const [u, k] = [supabaseUrl(), supabaseSecret()];
  if (!u || !k) throw new Error("NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY are not set on this server.");
  client = createClient(u, k, {
    auth: { persistSession: false, autoRefreshToken: false },
    // Never let Next.js cache a database answer, and don't hang a request on a slow database.
    global: { fetch: (input, init) => fetch(input, { ...init, cache: "no-store", signal: init?.signal ?? AbortSignal.timeout(15_000) }) },
  });
  return client;
}

/**
 * An error from the database. When the database is slow or away, the digest starts with the status,
 * which is the only part of a server error that Next.js passes on to error pages.
 */
export function serviceError(what: string, message: string): Error {
  const error = new Error(`${what}: ${message}`);
  const status = outageStatus(message);
  return status ? Object.assign(error, { digest: `${status}-${crypto.randomUUID().slice(0, 8)}` }) : error;
}

/** 504 when a service was too slow, 503 when it could not be reached, null for any other problem. */
export function outageStatus(message: string): 503 | 504 | null {
  if (/TimeoutError|due to timeout|ETIMEDOUT|statement timeout/i.test(message)) return 504;
  if (/fetch failed|ECONNREFUSED|ECONNRESET|ENOTFOUND|EAI_AGAIN|connection (refused|closed)|\b50[23]\b/i.test(message)) return 503;
  return null;
}

/** The table or function comes with a migration that this database doesn't have yet. */
export const notMigrated = (error: { code?: string } | null) => Boolean(error?.code && ["PGRST202", "PGRST205", "42P01", "42883"].includes(error.code));

/** Unwraps a Supabase result. The database message goes to the log, never to the visitor. */
export function must<T>(res: { data: T; error: { message: string } | null }, what: string): NonNullable<T> {
  if (res.error) throw serviceError(what, res.error.message);
  return res.data as NonNullable<T>;
}

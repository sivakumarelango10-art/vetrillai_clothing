import "server-only";
import { createCipheriv, createDecipheriv, createHash, hkdfSync, randomBytes } from "node:crypto";
import { z } from "zod";
import { getContent } from "@/cms/content";
import { formatFollowers, instagramHandle, STARTING_FOLLOWERS } from "@/lib/followers";
import { dbConfigured, must, notMigrated, serverDb, supabaseSecret } from "./db";
import { logError } from "./log";

/*
 * The follower count, from Meta's Instagram API with Instagram Login (permission instagram_business_basic).
 * It needs a Business or Creator account. Visitors never cause a request to Instagram: the schedule in
 * vercel.json and the button in the admin settings do, and the store shows the number saved last.
 */
const API = "https://graph.instagram.com";
const VERSION = "v27.0";
const DAY = 86_400_000;
/** Tokens live for 60 days; renewing halfway leaves plenty of tries. */
const RENEW_BEFORE = 30 * DAY;

export type SyncProblem = "not_connected" | "expired" | "permission" | "rate_limited" | "wrong_account" | "unavailable" | "unexpected";
const MESSAGE: Record<SyncProblem, string> = {
  not_connected: "Instagram isn't connected yet. Set INSTAGRAM_ACCESS_TOKEN on the server.",
  expired: "Instagram no longer accepts the access token. Create a new one in the Meta app and replace INSTAGRAM_ACCESS_TOKEN.",
  permission: "The access token may not read the follower count. The account must be a Business or Creator account and the token needs the instagram_business_basic permission.",
  rate_limited: "Instagram received too many requests. Syncing pauses for an hour.",
  wrong_account: "The access token belongs to another Instagram account than the Instagram link above.",
  unavailable: "Instagram didn't answer. The next sync tries again.",
  unexpected: "Instagram sent an answer without a follower count. The next sync tries again.",
};

class InstagramError extends Error {
  constructor(
    public problem: SyncProblem,
    detail = "",
  ) {
    super(`Instagram: ${problem}${detail && ` (${detail})`}`);
  }
}

const envToken = () => process.env.INSTAGRAM_ACCESS_TOKEN?.trim() ?? "";

/* ------------------------------ The access token ------------------------------ */

// The database only ever holds the renewed token encrypted, with a key that never leaves the server.
const key = () => Buffer.from(hkdfSync("sha256", supabaseSecret() ?? "", "", "instagram-access-token", 32));
/** Tells whether a saved token was renewed from the one that is set on the server now. */
const sourceOf = (token: string) => createHash("sha256").update(token).digest("hex").slice(0, 16);

export function seal(token: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  return Buffer.concat([iv, cipher.update(token, "utf8"), cipher.final(), cipher.getAuthTag()]).toString("base64");
}

export function unseal(sealed: string) {
  const raw = Buffer.from(sealed, "base64");
  const plain = createDecipheriv("aes-256-gcm", key(), raw.subarray(0, 12));
  plain.setAuthTag(raw.subarray(-16));
  return Buffer.concat([plain.update(raw.subarray(12, -16)), plain.final()]).toString("utf8");
}

interface SavedToken {
  token_cipher: string;
  token_source: string;
  token_expires_at: string | null;
}

/** The renewed token while it belongs to the one set on the server, otherwise that one. */
function currentToken(saved: SavedToken): { token: string; expiresAt: string | null } {
  const env = envToken();
  if (saved.token_cipher && saved.token_source === sourceOf(env)) {
    try {
      return { token: unseal(saved.token_cipher), expiresAt: saved.token_expires_at };
    } catch {
      // SUPABASE_SECRET_KEY was replaced, so the saved copy can't be read any more. The token on the server still works.
    }
  }
  return { token: env, expiresAt: null };
}

/* ------------------------------ Requests ------------------------------ */

const EXPIRED = [102, 190];
const LIMITED = [4, 17, 32, 613, 80002];

/** Meta's own error text is never kept: for a malformed token it repeats the token. */
async function request(path: string, init?: RequestInit): Promise<unknown> {
  const res = await fetch(`${API}${path}`, { ...init, cache: "no-store", signal: AbortSignal.timeout(10_000) }).catch((e: unknown) => {
    throw new InstagramError("unavailable", e instanceof Error ? e.name : "");
  });
  const body = (await res.json().catch(() => null)) as { error?: { code?: number; error_subcode?: number } } | null;
  if (res.ok && body && !body.error) return body;
  const code = Number(body?.error?.code ?? 0);
  const detail = `status ${res.status}, code ${code}/${Number(body?.error?.error_subcode ?? 0)}`;
  if (LIMITED.includes(code) || res.status === 429) throw new InstagramError("rate_limited", detail);
  if (EXPIRED.includes(code) || res.status === 401) throw new InstagramError("expired", detail);
  if (code === 10 || (code >= 200 && code < 300) || res.status === 403) throw new InstagramError("permission", detail);
  throw new InstagramError(res.ok ? "unexpected" : "unavailable", detail);
}

const account = z.object({ username: z.string(), followers_count: z.number().int().min(0).max(2_000_000_000) });

async function readAccount(token: string) {
  const body = await request(`/${VERSION}/me?fields=username,followers_count`, { headers: { Authorization: `Bearer ${token}` } });
  // The documentation shows the account inside a list; the API also answers with the account itself.
  const list = (body as { data?: unknown }).data;
  const found = account.safeParse(Array.isArray(list) ? list[0] : body);
  if (!found.success) throw new InstagramError("unexpected");
  return found.data;
}

/** A new token for another 60 days, or null: a token must be a day old before it can be renewed. */
async function renew(token: string) {
  try {
    const body = z.object({ access_token: z.string().min(1), expires_in: z.number().positive() }).parse(await request(`/refresh_access_token?${new URLSearchParams({ grant_type: "ig_refresh_token", access_token: token })}`));
    return { token_cipher: seal(body.access_token), token_source: sourceOf(envToken()), token_expires_at: new Date(Date.now() + body.expires_in * 1000).toISOString() };
  } catch (e) {
    console.warn(JSON.stringify({ level: "warn", source: "api", route: "instagram.renew", message: e instanceof InstagramError ? e.message : "unreadable answer" }));
    return null;
  }
}

/* ------------------------------ Syncing ------------------------------ */

export type SyncResult =
  | { state: "ok"; followers: number; /** The number on the store reads differently now. */ changed: boolean }
  | { state: "skipped"; reason: "running" | "too_soon" | "rate_limited" | "not_ready" }
  | { state: "failed"; problem: SyncProblem; message: string };

/** `gap` is how many seconds must have passed since the last attempt. */
export async function syncFollowers(gap: number): Promise<SyncResult> {
  if (!envToken()) return { state: "failed", problem: "not_connected", message: MESSAGE.not_connected };
  const db = serverDb();
  const claim = await db.rpc("claim_instagram_sync", { p_gap: gap });
  if (notMigrated(claim.error)) return { state: "skipped", reason: "not_ready" };
  const got = must(claim, "instagram sync") as "ok" | "running" | "too_soon" | "rate_limited";
  if (got !== "ok") return { state: "skipped", reason: got };

  const save = async (values: Record<string, unknown>) => {
    const { error } = await db.from("instagram_sync").update({ running_since: null, ...values }).eq("id", true);
    if (error) throw new Error(`instagram sync: ${error.message}`);
  };
  try {
    const saved = must(await db.from("instagram_sync").select("follower_count, token_cipher, token_source, token_expires_at").eq("id", true).single(), "instagram sync") as SavedToken & { follower_count: number };
    const { token, expiresAt } = currentToken(saved);
    const [{ username, followers_count: followers }, { settings }] = await Promise.all([readAccount(token), getContent()]);
    const expected = instagramHandle(settings.store.instagram);
    if (expected && expected !== username.toLowerCase()) throw new InstagramError("wrong_account");
    const renewed = !expiresAt || Date.parse(expiresAt) - Date.now() < RENEW_BEFORE ? await renew(token) : null;
    await save({ follower_count: followers, synced_at: new Date().toISOString(), status: "ok", error_code: "", error: "", not_before: null, ...renewed });
    return { state: "ok", followers, changed: formatFollowers(followers) !== formatFollowers(saved.follower_count) };
  } catch (e) {
    const problem = e instanceof InstagramError ? e.problem : "unavailable";
    await logError({ source: "api", route: "instagram.sync", status: 502, code: "BAD_GATEWAY", error: e });
    // The count and the time of the last good sync stay as they are.
    await save({ status: "failed", error_code: problem, error: MESSAGE[problem], ...(problem === "rate_limited" && { not_before: new Date(Date.now() + 3_600_000).toISOString() }) });
    return { state: "failed", problem, message: MESSAGE[problem] };
  }
}

/* ------------------------------ For the admin settings ------------------------------ */

export interface InstagramStatus {
  /** False until migration 0009 has been applied. */
  ready: boolean;
  connected: boolean;
  scheduled: boolean;
  followers: number;
  syncedAt: string | null;
  attemptedAt: string | null;
  running: boolean;
  problem: string;
  tokenExpiresAt: string | null;
}

/** Says what is configured and how the last sync went, never the token. */
export async function instagramStatus(): Promise<InstagramStatus | null> {
  if (!dbConfigured()) return null;
  const { data, error } = await serverDb().from("instagram_sync").select("follower_count, synced_at, status, error, attempted_at, running_since, token_source, token_expires_at").eq("id", true).maybeSingle();
  const setup = { connected: Boolean(envToken()), scheduled: Boolean(process.env.CRON_SECRET) };
  if (notMigrated(error) || (!error && !data)) return { ready: false, ...setup, followers: STARTING_FOLLOWERS, syncedAt: null, attemptedAt: null, running: false, problem: "", tokenExpiresAt: null };
  if (error) throw new Error(`instagram: ${error.message}`);
  const r = data!;
  return {
    ready: true,
    ...setup,
    followers: r.follower_count,
    syncedAt: r.synced_at,
    attemptedAt: r.attempted_at,
    running: Boolean(r.running_since) && Date.now() - Date.parse(r.running_since) < 120_000,
    problem: r.status === "failed" ? r.error : "",
    tokenExpiresAt: setup.connected && r.token_source === sourceOf(envToken()) ? r.token_expires_at : null,
  };
}

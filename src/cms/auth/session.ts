/*
 * Admin sessions: HMAC-SHA256 signed tokens in an httpOnly cookie.
 * Uses Web Crypto only, so it runs in both the proxy and Node.
 *
 * Configuration (server env, never NEXT_PUBLIC_):
 *   ADMIN_SESSION_SECRET   ≥ 32 random characters (required)
 *   ADMIN_EMAIL            sign-in email for the owner account
 *   ADMIN_PASSWORD         owner password (full access)
 *   EDITOR_EMAIL / EDITOR_PASSWORD   optional editor account (content only, cannot publish settings/restore)
 * When Supabase Auth is connected, replace `verifyCredentials` with
 * supabase.auth.signInWithPassword + an admin_users role lookup.
 */

export const SESSION_COOKIE = "vt_admin";
export const SESSION_TTL_SECONDS = 60 * 60 * 12;

export type Role = "owner" | "editor";
export interface Session {
  sub: string;
  role: Role;
  exp: number;
}

const enc = new TextEncoder();

function b64url(bytes: ArrayBuffer | Uint8Array) {
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let s = "";
  arr.forEach((b) => (s += String.fromCharCode(b)));
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromB64url(s: string) {
  const pad = s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4);
  return Uint8Array.from(atob(pad), (c) => c.charCodeAt(0));
}

export function authConfigured() {
  const secret = process.env.ADMIN_SESSION_SECRET ?? "";
  return secret.length >= 32 && Boolean(process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD);
}

async function key() {
  return crypto.subtle.importKey("raw", enc.encode(process.env.ADMIN_SESSION_SECRET ?? ""), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}

export async function signSession(session: Omit<Session, "exp">, ttl = SESSION_TTL_SECONDS) {
  const payload: Session = { ...session, exp: Math.floor(Date.now() / 1000) + ttl };
  const body = b64url(enc.encode(JSON.stringify(payload)));
  const sig = await crypto.subtle.sign("HMAC", await key(), enc.encode(body));
  return `${body}.${b64url(sig)}`;
}

export async function verifySession(token: string | undefined | null): Promise<Session | null> {
  if (!token || !authConfigured()) return null;
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;
  try {
    const ok = await crypto.subtle.verify("HMAC", await key(), fromB64url(sig), enc.encode(body));
    if (!ok) return null;
    const payload = JSON.parse(new TextDecoder().decode(fromB64url(body))) as Session;
    if (typeof payload.exp !== "number" || payload.exp < Date.now() / 1000) return null;
    if (payload.role !== "owner" && payload.role !== "editor") return null;
    return payload;
  } catch {
    return null;
  }
}

async function digest(s: string) {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(s)));
}

/** Constant-time comparison of two strings via their SHA-256 digests. */
async function safeEqual(a: string, b: string) {
  const [x, y] = await Promise.all([digest(a), digest(b)]);
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}

export async function verifyCredentials(email: string, password: string): Promise<Session["role"] | null> {
  if (!authConfigured()) return null;
  const e = email.trim().toLowerCase();
  const accounts: { email?: string; password?: string; role: Role }[] = [
    { email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD, role: "owner" },
    { email: process.env.EDITOR_EMAIL, password: process.env.EDITOR_PASSWORD, role: "editor" },
  ];
  for (const acc of accounts) {
    if (!acc.email || !acc.password) continue;
    const emailOk = await safeEqual(e, acc.email.trim().toLowerCase());
    const passOk = await safeEqual(password, acc.password);
    if (emailOk && passOk) return acc.role;
  }
  return null;
}

import "server-only";
import { createHmac } from "node:crypto";
import { headers } from "next/headers";
import { dbConfigured, serverDb } from "./db";
import { UserError } from "./session";

/*
 * Shared rate limits, counted atomically in Postgres so every server instance sees the same numbers.
 * Each scope has [attempts, seconds] windows per network address and per account. Address limits are
 * generous because many phones on one mobile network share an address. Sign-in and password reset
 * count each account per address (`pair`) and only loosely per account, so a stranger's
 * wrong guesses can't lock the owner out.
 */
type Window = [limit: number, seconds: number];
const MIN = 60;
const HOUR = 3600;
const DAY = 86400;

const RULES = {
  login: { ip: [[30, 5 * MIN], [150, HOUR]], account: [[300, HOUR]], pair: [[8, 10 * MIN], [40, DAY]] },
  register: { ip: [[10, 10 * MIN], [40, DAY]], account: [[3, 10 * MIN]] },
  password_reset: { ip: [[10, 10 * MIN], [40, DAY]], account: [[10, HOUR]], pair: [[3, 15 * MIN], [8, DAY]] },
  oauth: { ip: [[30, 5 * MIN], [200, HOUR]], account: [] },
  quote: { ip: [[120, MIN], [1500, HOUR]], account: [] },
  checkout: { ip: [[20, 5 * MIN], [100, HOUR]], account: [[8, 5 * MIN], [30, DAY]] },
  payment: { ip: [[60, 5 * MIN]], account: [[20, 10 * MIN]] },
  coupon: { ip: [[20, MIN], [150, HOUR]], account: [] },
  contact: { ip: [[5, 10 * MIN], [30, DAY]], account: [[5, HOUR]] },
  newsletter: { ip: [[5, 10 * MIN], [40, DAY]], account: [] },
  account: { ip: [[120, 5 * MIN]], account: [[60, 5 * MIN]] },
  review: { ip: [[10, 10 * MIN]], account: [[5, HOUR]] },
  // One request per photo.
  upload: { ip: [], account: [[200, 5 * MIN], [1000, HOUR]] },
  admin: { ip: [], account: [[240, MIN], [4000, HOUR]] },
} satisfies Record<string, { ip: Window[]; account: Window[]; pair?: Window[] }>;

export type RateScope = keyof typeof RULES;

export class RateLimitError extends UserError {
  constructor(public retryAfter: number) {
    super(`Too many attempts. Please try again in ${retryAfter < 90 ? `${retryAfter} seconds` : `${Math.ceil(retryAfter / 60)} minutes`}.`);
  }
}

/** The visitor's address. Vercel overwrites both headers, so they can't be spoofed there. */
export async function clientIp() {
  const h = await headers();
  return h.get("x-real-ip") || h.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
}

/** Addresses and emails are stored only as keyed hashes. */
const hash = (v: string) => createHmac("sha256", process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || "dev").update(v).digest("base64url").slice(0, 22);

/** Counts this attempt and throws RateLimitError when a limit is passed. */
export async function rateLimit(scope: RateScope, account?: string) {
  // Without a database (local file mode) there is nothing shared to protect.
  if (!dbConfigured()) return;
  const rule: { ip: Window[]; account: Window[]; pair?: Window[] } = RULES[scope];
  const ip = hash(`ip:${await clientIp()}`);
  const acc = account ? hash(`acc:${account.toLowerCase()}`) : "";
  const windows = [
    ...rule.ip.map((w) => [`ip:${ip}`, ...w] as const),
    ...(acc ? rule.account.map((w) => [`acc:${acc}`, ...w] as const) : []),
    ...(acc ? (rule.pair ?? []).map((w) => [`pair:${ip}:${acc}`, ...w] as const) : []),
  ];
  if (!windows.length) return;
  const { data, error } = await serverDb().rpc("rate_limit_hit", { p_scope: scope, p_keys: windows.map((w) => w[0]), p_limits: windows.map((w) => w[1]), p_windows: windows.map((w) => w[2]) });
  if (error) throw new Error(`rate limit: ${error.message}`);
  if (data > 0) throw new RateLimitError(data);
}

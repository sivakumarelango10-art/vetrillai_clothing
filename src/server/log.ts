import "server-only";
import { randomUUID } from "node:crypto";
import { dbConfigured, serverDb } from "./db";

/*
 * The error log. Administrators read it under Settings › Error log; the same line goes to the server output.
 * Messages are cleaned first: no addresses, keys or tokens, and no line breaks that could fake another entry.
 */
export type LogSource = "page" | "api" | "action" | "auth" | "payment" | "email" | "cms";

export interface LogEntry {
  source: LogSource;
  status: number;
  code: string;
  /** Where it happened: a route pattern or the name of an action. Never an address with ids in it. */
  route: string;
  error?: unknown;
  requestId?: string;
}

const SECRETS: [RegExp, string][] = [
  [/\b[a-z][a-z0-9+.-]*:\/\/[^\s/@]+@/gi, "[credentials]@"],
  [/\bBearer\s+\S+/gi, "[token]"],
  [/\beyJ[\w-]+\.[\w-]+(\.[\w-]+)?/g, "[token]"],
  [/\b(sb_secret|sb_publishable|rzp_live|rzp_test|whsec|re|sk|pk)_[\w-]{6,}/gi, "[key]"],
  [/((?:password|passwd|secret|token|api_?key|authorization|cookie)["']?\s*[:=]\s*)["']?[^\s"',;&}]+/gi, "$1[hidden]"],
  [/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, "[email]"],
  [/\?[^\s"')]+/g, "?[query]"],
  [/\+?\d[\d -]{7,}\d/g, "[number]"],
];

/** One safe line of text. */
export function redact(text: string, max = 300): string {
  const clean = SECRETS.reduce((s, [pattern, replacement]) => s.replace(pattern, replacement), text.slice(0, 4000));
  // Control characters, and the invisible ones that change how a line reads.
  return clean.replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]+/gu, " ").replace(/\s+/g, " ").trim().slice(0, max);
}

export const newRequestId = () => randomUUID().slice(0, 8);

const describe = (e: unknown) => (e instanceof Error ? `${e.name}: ${e.message}` : typeof e === "string" ? e : e === undefined ? "" : JSON.stringify(e));

/** Repeats of one problem on one day share a row with a counter, so an attack or an outage can't fill the database. */
export async function logError({ source, status, code, route, error, requestId = newRequestId() }: LogEntry): Promise<string> {
  const message = redact(describe(error));
  const stack = error instanceof Error && status >= 500 ? redact(error.stack ?? "", 1500) : undefined;
  console[status >= 500 ? "error" : "warn"](JSON.stringify({ level: status >= 500 ? "error" : "warn", source, status, code, route: redact(route, 120), requestId, message, stack }));
  if (!dbConfigured()) return requestId;
  try {
    const saved = await serverDb().rpc("log_error", { p_source: source, p_status: status, p_code: code, p_route: redact(route, 120), p_message: message, p_request_id: redact(requestId, 40) });
    if (saved.error) console.warn(JSON.stringify({ level: "warn", source: "log", message: redact(saved.error.message) }));
  } catch (e) {
    // The database may be the very thing that failed; the line above is still in the server output.
    console.warn(JSON.stringify({ level: "warn", source: "log", message: redact(describe(e)) }));
  }
  return requestId;
}

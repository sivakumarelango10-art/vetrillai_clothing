import "server-only";
import { unstable_rethrow } from "next/navigation";
import type { ActionResult } from "@/types";
import { toFailure } from "./failure";
import type { LogSource } from "./log";

/** Runs a server action: expected problems become a message, anything else is logged and stays private. */
export async function action<T>(name: string, run: () => Promise<T>, source: LogSource = "action"): Promise<ActionResult<T>> {
  try {
    return { ok: true, data: await run() };
  } catch (e) {
    unstable_rethrow(e);
    return failed(name, e, source);
  }
}

/** What a failed action sends back. Only unexpected problems carry a reference to look up in the error log. */
export function failed(name: string, e: unknown, source: LogSource = "action"): Extract<ActionResult<never>, { ok: false }> {
  const f = toFailure(source, name, e);
  return { ok: false, error: f.message, code: f.code, ...(f.status >= 500 ? { reference: f.requestId } : {}) };
}

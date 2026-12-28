import { toast } from "sonner";
import type { ActionResult } from "@/types";

type Failed = Extract<ActionResult<never>, { ok: false }>;

const failed = (code: string, error: string): Failed => ({ ok: false, code, error });

/**
 * Waits for a server action. A dropped connection, a server that doesn't answer or a session that
 * ended comes back as a normal failed result, so a form keeps what was typed and can be sent again.
 */
export async function call<T>(request: Promise<ActionResult<T>>, seconds = 45): Promise<ActionResult<T>> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const slow = new Promise<Failed>((done) => {
    timer = setTimeout(() => done(failed("REQUEST_TIMEOUT", "This is taking longer than usual. Check your connection and try again.")), seconds * 1000);
  });
  try {
    return await Promise.race([request, slow]);
  } catch (e) {
    // redirect() from a server action travels as an error that Next.js has to see.
    if (typeof e === "object" && e !== null && "digest" in e && String(e.digest).startsWith("NEXT_")) throw e;
    if (typeof navigator !== "undefined" && !navigator.onLine) return failed("NETWORK_ERROR", "You're offline. Check your internet connection and try again.");
    console.error(e);
    return failed("NETWORK_ERROR", "We couldn't reach the store. Check your connection and try again.");
  } finally {
    clearTimeout(timer);
  }
}

/** One look for every failed action: what went wrong, what helps, and the reference for the error log. */
export function showError(result: Failed, title?: string) {
  const reference = result.reference && `Reference ${result.reference}`;
  toast.error(title ?? result.error, {
    description: [title && result.error, result.issues?.slice(0, 3).join(" · "), reference].filter(Boolean).join(" · ") || undefined,
    ...(result.code === "UNAUTHENTICATED" && {
      duration: 15_000,
      action: { label: "Sign in", onClick: () => window.location.assign(`/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`) },
    }),
  });
}

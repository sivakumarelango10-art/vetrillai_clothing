import type { Role } from "@/types";
import { isStaff } from "./admin-sections";

/** Only ever returns a path on this site, so sign-in links can't send people elsewhere. */
export function safePath(next: string | null | undefined, fallback: string): string {
  if (!next?.startsWith("/")) return fallback;
  try {
    const base = "http://internal.invalid";
    const url = new URL(next, base);
    if (url.origin !== base || url.pathname.startsWith("//")) return fallback;
    return url.pathname + url.search + url.hash;
  } catch {
    return fallback;
  }
}

/**
 * Where to go after signing in: customers to the homepage, staff to the admin panel. Somebody who was sent to
 * sign in from a particular page (a product, the checkout, one of their orders) goes back to exactly that page.
 * The account page itself doesn't count: the header's account button is just how people sign in.
 */
export function landingPath(role: Role, next?: string | null) {
  const home = isStaff(role) ? "/admin" : "/";
  const path = safePath(next, home);
  return /^\/account\/?([?#]|$)/.test(path) || (!isStaff(role) && /^\/admin(\/|\?|$)/.test(path)) ? home : path;
}

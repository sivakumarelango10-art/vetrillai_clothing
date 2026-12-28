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

/** Where to go after signing in. Each role has its own start page: asking for the other one's leads to theirs. */
export function landingPath(role: Role, next?: string | null) {
  const home = isStaff(role) ? "/admin" : "/account";
  const path = safePath(next, home);
  return (isStaff(role) ? /^\/account\/?([?#]|$)/ : /^\/admin(\/|\?|$)/).test(path) ? home : path;
}

import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SESSION_COOKIE, verifySession, type Role, type Session } from "./session";

export async function getSession(): Promise<Session | null> {
  const store = await cookies();
  return verifySession(store.get(SESSION_COOKIE)?.value);
}

/** For server components: redirect to the login page when not signed in. */
export async function requireAdminPage(): Promise<Session> {
  const session = await getSession();
  if (!session) redirect("/admin/login");
  return session;
}

export class AuthError extends Error {}

/** For server actions / route handlers: throws instead of redirecting. */
export async function requireAdmin(roles: Role[] = ["owner", "editor"]): Promise<Session> {
  const session = await getSession();
  if (!session) throw new AuthError("Your admin session has expired. Please sign in again.");
  if (!roles.includes(session.role)) throw new AuthError("Your role doesn't allow this action.");
  return session;
}

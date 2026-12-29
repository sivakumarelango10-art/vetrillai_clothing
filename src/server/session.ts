import "server-only";
import { forbidden, redirect } from "next/navigation";
import { cache } from "react";
import { isSupabaseConfigured } from "@/utils/supabase/config";
import { createClient } from "@/utils/supabase/server";
import { HIDEABLE_SECTIONS, isStaff, type AdminSection } from "@/lib/admin-sections";
import type { CurrentUser } from "@/types";
import { serviceError } from "./db";

/** An error whose message is safe to show to the visitor. */
export class UserError extends Error {}
export class AuthError extends UserError {
  constructor(
    message: string,
    public status: 401 | 403 = 401,
  ) {
    super(message);
  }
}

/**
 * The signed-in person, or null. The session token is verified, and the role and
 * account status always come from the profiles table, never from the token.
 */
export const getUser = cache(async (): Promise<CurrentUser | null> => {
  const session = await getSession();
  return session && readProfile(session);
});

type Session = { supabase: Awaited<ReturnType<typeof createClient>>; id: string };

/** Who the verified token belongs to. Says nothing yet about their role or whether the account is still active. */
async function getSession(): Promise<Session | null> {
  if (!isSupabaseConfigured) return null;
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  return data?.claims.sub ? { supabase, id: data.claims.sub } : null;
}

async function readProfile({ supabase, id }: Session): Promise<CurrentUser | null> {
  const { data: p, error } = await supabase.from("profiles").select("id, email, full_name, phone, avatar_url, role, account_status, created_at").eq("id", id).maybeSingle();
  if (error) throw serviceError("profile", error.message);
  if (!p || p.account_status !== "active") return null;
  return { id: p.id, email: p.email, fullName: p.full_name, phone: p.phone, avatarUrl: p.avatar_url, role: p.role === "admin" || p.role === "developer" ? p.role : "user", createdAt: p.created_at };
}

/** For pages: sends visitors to the common sign-in page. */
export async function requireUserPage(next: string): Promise<CurrentUser> {
  return (await getUser()) ?? redirect(`/login?next=${encodeURIComponent(next)}`);
}

export async function requireAdminPage(): Promise<CurrentUser> {
  const user = await requireUserPage("/admin");
  // The proxy already answered 403. This holds even if a request ever gets past it.
  if (!isStaff(user.role)) forbidden();
  return user;
}

export async function requireDeveloperPage(): Promise<CurrentUser> {
  const user = await requireAdminPage();
  if (user.role !== "developer") forbidden();
  return user;
}

/** Sections turned off by a developer, for everybody in the admin panel. */
export const readHiddenSections = cache(async (): Promise<AdminSection[]> => {
  const { data, error } = await (await createClient()).from("admin_sections").select("section").eq("hidden", true);
  if (error) throw serviceError("admin sections", error.message);
  // The table may still name sections that no longer exist.
  return HIDEABLE_SECTIONS.filter((s) => data.some((r) => r.section === s));
});

/** Sections this person may not use. Developers may use all of them. */
export async function hiddenFor(user: CurrentUser): Promise<ReadonlySet<AdminSection>> {
  return new Set(user.role === "developer" ? [] : await readHiddenSections());
}

/** For server actions and route handlers: throws instead of redirecting. */
export async function requireUser(): Promise<CurrentUser> {
  const user = await getUser();
  if (!user) throw signedOut();
  return user;
}

const signedOut = () => new AuthError("Please sign in to continue.");

/**
 * With `section`, also refuses administrators while a developer has that section hidden.
 * The checks don't depend on each other, so they are asked for together; all of them must pass.
 * `also` is one more check that needs nothing but the id, such as a rate limit.
 */
export async function requireAdmin(section?: AdminSection, also?: (id: string) => Promise<void>): Promise<CurrentUser> {
  const session = await getSession();
  if (!session) throw signedOut();
  const [user, hidden, live] = await Promise.all([
    readProfile(session),
    section ? readHiddenSections() : ([] as AdminSection[]),
    // Ask the auth server too, so a session that was revoked stops working at once for admin work.
    session.supabase.auth.getUser(),
    also?.(session.id),
  ]);
  if (!user) throw signedOut();
  if (!isStaff(user.role)) throw new AuthError("Only an administrator can do this.", 403);
  if (section && user.role !== "developer" && hidden.includes(section)) throw new AuthError("This section is turned off. Ask your developer to turn it on.", 403);
  if (live.error) throw new AuthError("Your session has expired. Please sign in again.");
  return user;
}

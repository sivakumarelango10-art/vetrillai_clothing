import "server-only";
import { forbidden, redirect } from "next/navigation";
import { cache } from "react";
import { isSupabaseConfigured } from "@/utils/supabase/config";
import { createClient } from "@/utils/supabase/server";
import { isStaff, type AdminSection } from "@/lib/admin-sections";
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
  if (!isSupabaseConfigured) return null;
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const id = data?.claims.sub;
  if (!id) return null;
  const { data: p, error } = await supabase.from("profiles").select("id, email, full_name, phone, avatar_url, role, account_status, created_at").eq("id", id).maybeSingle();
  if (error) throw serviceError("profile", error.message);
  if (!p || p.account_status !== "active") return null;
  return { id: p.id, email: p.email, fullName: p.full_name, phone: p.phone, avatarUrl: p.avatar_url, role: p.role === "admin" || p.role === "developer" ? p.role : "user", createdAt: p.created_at };
});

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
  return data.map((r) => r.section as AdminSection);
});

/** Sections this person may not use. Developers may use all of them. */
export async function hiddenFor(user: CurrentUser): Promise<ReadonlySet<AdminSection>> {
  return new Set(user.role === "developer" ? [] : await readHiddenSections());
}

/** For server actions and route handlers: throws instead of redirecting. */
export async function requireUser(): Promise<CurrentUser> {
  const user = await getUser();
  if (!user) throw new AuthError("Please sign in to continue.");
  return user;
}

/** With `section`, also refuses administrators while a developer has that section hidden. */
export async function requireAdmin(section?: AdminSection): Promise<CurrentUser> {
  const user = await requireUser();
  if (!isStaff(user.role)) throw new AuthError("Only an administrator can do this.", 403);
  if (section && (await hiddenFor(user)).has(section)) throw new AuthError("This section is turned off. Ask your developer to turn it on.", 403);
  // Ask the auth server too, so a session that was revoked stops working at once for admin work.
  const { error } = await (await createClient()).auth.getUser();
  if (error) throw new AuthError("Your session has expired. Please sign in again.");
  return user;
}

export async function requireDeveloper(): Promise<CurrentUser> {
  const user = await requireAdmin();
  if (user.role !== "developer") throw new AuthError("Only a developer can do this.", 403);
  return user;
}

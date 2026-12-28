import { draftMode } from "next/headers";
import { redirect } from "next/navigation";
import { isStaff } from "@/lib/admin-sections";
import { apiError, notAllowed } from "@/server/http";
import { getUser } from "@/server/session";

/**
 * Enables Draft Mode for a signed-in admin and opens a storefront path.
 * GET /api/preview?path=/about   ·   GET /api/preview?exit=1&path=/
 * Only same-site paths are accepted (no open redirects).
 */
export async function GET(request: Request) {
  const user = await getUser();
  // The proxy already sent signed-out visitors to /login and customers to the 403 page.
  if (!user) return apiError(401);
  if (!isStaff(user.role)) return apiError(403);
  const url = new URL(request.url);
  const raw = url.searchParams.get("path") || "/";
  const path = /^\/(?![/\\])/.test(raw) && !raw.startsWith("/admin") ? raw : "/";
  const draft = await draftMode();
  if (url.searchParams.get("exit")) draft.disable();
  else draft.enable();
  redirect(path);
}

export const POST = notAllowed("GET");
export const PUT = POST;
export const PATCH = POST;
export const DELETE = POST;

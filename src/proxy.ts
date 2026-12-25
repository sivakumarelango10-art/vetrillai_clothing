import { NextResponse, type NextRequest } from "next/server";
import { updateSession } from "@/utils/supabase/middleware";

const under = (pathname: string, base: string) => pathname === base || pathname.startsWith(`${base}/`);

/*
 * Refreshes the Supabase session on every page and sends signed-out visitors to /login.
 * This only redirects early. Roles and account status are checked in the database by
 * every protected page, server action and route handler (src/server/session.ts).
 */
export async function proxy(request: NextRequest) {
  const { response, signedIn } = await updateSession(request);
  const { pathname, search } = request.nextUrl;
  const target = signedIn
    ? null
    : pathname === "/admin/login"
      ? "/login"
      : pathname === "/api/preview" || under(pathname, "/admin") || under(pathname, "/account") || under(pathname, "/checkout")
        ? `/login?next=${encodeURIComponent(pathname.startsWith("/api/") ? "/admin" : pathname + search)}`
        : null;
  if (!target) return response;
  const redirect = NextResponse.redirect(new URL(target, request.url));
  // Keep any session cookies that were just refreshed or cleared.
  response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
  return redirect;
}

export const config = {
  // Keep APIs out of the proxy to avoid buffering large uploads; preview still uses the sign-in gate.
  matcher: [
    "/((?!api/|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
    "/api/preview",
  ],
};

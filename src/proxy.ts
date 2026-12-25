import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifySession } from "@/cms/auth/session";
import { updateSession } from "@/utils/supabase/middleware";

function preserveSupabaseCookies(source: NextResponse, target: NextResponse) {
  source.cookies.getAll().forEach((cookie) => target.cookies.set(cookie));
  return target;
}

/*
 * Refreshes the Supabase session on every page, and gates the admin panel and preview.
 * This only redirects early; every server action and route handler
 * re-verifies the session itself (see src/cms/auth/server.ts).
 */
export async function proxy(request: NextRequest) {
  const supabaseResponse = await updateSession(request);
  const { pathname, search } = request.nextUrl;
  const isProtected = pathname === "/admin" || pathname.startsWith("/admin/") || pathname === "/api/preview";
  if (!isProtected || pathname === "/admin/login") return supabaseResponse;

  const session = await verifySession(request.cookies.get(SESSION_COOKIE)?.value);
  if (session) return supabaseResponse;

  if (pathname.startsWith("/api/")) {
    return preserveSupabaseCookies(
      supabaseResponse,
      NextResponse.json({ error: "Unauthorised" }, { status: 401 }),
    );
  }
  const url = request.nextUrl.clone();
  url.pathname = "/admin/login";
  url.search = `?next=${encodeURIComponent(pathname + search)}`;
  return preserveSupabaseCookies(supabaseResponse, NextResponse.redirect(url));
}

export const config = {
  // Keep APIs out of the proxy to avoid buffering large uploads; preview still uses the admin gate.
  matcher: [
    "/((?!api/|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
    "/api/preview",
  ],
};

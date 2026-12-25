import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifySession } from "@/cms/auth/session";

/*
 * Optimistic gate for the admin panel, preview and CMS APIs.
 * This only redirects early; every server action and route handler
 * re-verifies the session itself (see src/cms/auth/server.ts).
 */
export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  if (pathname === "/admin/login") return NextResponse.next();

  const session = await verifySession(request.cookies.get(SESSION_COOKIE)?.value);
  if (session) return NextResponse.next();

  if (pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
  }
  const url = request.nextUrl.clone();
  url.pathname = "/admin/login";
  url.search = `?next=${encodeURIComponent(pathname + search)}`;
  return NextResponse.redirect(url);
}

export const config = {
  // /api/cms/media checks the session itself; keeping it out of the proxy avoids buffering large uploads.
  matcher: ["/admin/:path*", "/api/preview"],
};

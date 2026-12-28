import { NextResponse, type NextRequest } from "next/server";
import { DEVELOPER_SCREEN } from "@/lib/admin-sections";
import { updateSession } from "@/utils/supabase/middleware";

const under = (pathname: string, base: string) => pathname === base || pathname.startsWith(`${base}/`);

/*
 * Refreshes the Supabase session on every page, sends signed-out visitors to /login and answers
 * 403 to customers who open an admin address (and to administrators at the developer's screen), before any admin page starts to render.
 * This is the first check, not the only one: roles and account status are checked again in the
 * database by every protected page, server action and route handler (src/server/session.ts).
 */
export async function proxy(request: NextRequest) {
  const { response, signedIn, role } = await updateSession(request);
  const { pathname, search } = request.nextUrl;
  const staff = pathname === "/api/preview" || (under(pathname, "/admin") && pathname !== "/admin/login");
  // Keep any session cookies that were just refreshed or cleared.
  const withCookies = (answer: NextResponse) => {
    response.cookies.getAll().forEach((cookie) => answer.cookies.set(cookie));
    return answer;
  };

  if (!signedIn) {
    // A form or button on a page whose session ended: the action refuses it by itself and the page can say so, keeping what was typed.
    if (request.method === "POST" && request.headers.has("next-action")) return response;
    const target =
      pathname === "/admin/login"
        ? "/login"
        : staff || under(pathname, "/account") || under(pathname, "/checkout")
          ? `/login?next=${encodeURIComponent(pathname.startsWith("/api/") ? "/admin" : pathname + search)}`
          : null;
    return target ? withCookies(NextResponse.redirect(new URL(target, request.url))) : response;
  }
  // The same answer for every admin address, whether or not it exists. Unknown (the database didn't answer) is left to the page.
  const who = staff ? await role() : "unknown";
  if (who === "none" || (who === "admin" && under(pathname, DEVELOPER_SCREEN))) return withCookies(NextResponse.rewrite(new URL("/access-restricted", request.url), { status: 403 }));
  return response;
}

export const config = {
  // Keep APIs out of the proxy to avoid buffering large uploads; preview still uses the sign-in gate.
  matcher: [
    "/((?!api/|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
    "/api/preview",
    // Never skipped, also when the address ends like a file.
    "/admin/:path*",
  ],
};

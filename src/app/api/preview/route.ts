import { draftMode } from "next/headers";
import { redirect } from "next/navigation";
import { getUser } from "@/server/session";

/**
 * Enables Draft Mode for a signed-in admin and opens a storefront path.
 * GET /api/preview?path=/about   ·   GET /api/preview?exit=1&path=/
 * Only same-site paths are accepted (no open redirects).
 */
export async function GET(request: Request) {
  const user = await getUser();
  if (user?.role !== "admin") return new Response("Unauthorised", { status: 401 });
  const url = new URL(request.url);
  const raw = url.searchParams.get("path") || "/";
  const path = /^\/(?![/\\])/.test(raw) && !raw.startsWith("/admin") ? raw : "/";
  const draft = await draftMode();
  if (url.searchParams.get("exit")) draft.disable();
  else draft.enable();
  redirect(path);
}

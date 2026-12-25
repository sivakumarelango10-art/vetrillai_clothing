import "server-only";
import { headers } from "next/headers";

/**
 * This site's own address, for links in emails and sign-in redirects.
 * Taken from configuration; the request's Host header is trusted only for localhost.
 */
export async function siteOrigin(): Promise<string> {
  const host = (await headers()).get("host") ?? "";
  if (/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host)) return `http://${host}`;
  if (process.env.VERCEL_ENV === "preview" && process.env.VERCEL_URL) return `https://${process.env.VERCEL_BRANCH_URL || process.env.VERCEL_URL}`;
  const configured = process.env.NEXT_PUBLIC_SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "");
  if (!configured) throw new Error("NEXT_PUBLIC_SITE_URL is not set.");
  return new URL(configured).origin;
}

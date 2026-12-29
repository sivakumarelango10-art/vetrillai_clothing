import type { MetadataRoute } from "next";
import { SITE } from "@/constants/site";

/** Only says where the sitemap is. Pages that shouldn't be found say so themselves (noindex) or need a sign-in. */
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/" }, sitemap: new URL("/sitemap.xml", SITE.url).href };
}

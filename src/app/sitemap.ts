import type { MetadataRoute } from "next";
import { getContent } from "@/cms/content";
import { sitemapPaths } from "@/cms/sitemap";
import { SITE } from "@/constants/site";

/** Follows the published content: it changes with every publish and when a product sells out or returns. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  return sitemapPaths(await getContent()).map((path) => ({ url: new URL(path, SITE.url).href }));
}

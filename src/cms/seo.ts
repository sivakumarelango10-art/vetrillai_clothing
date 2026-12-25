import type { Metadata } from "next";
import type { Seo, SiteContent } from "./schema";

/** Builds Next.js metadata from page-level SEO with site-wide fallbacks. */
export function buildMetadata(content: SiteContent, page: { title?: string; seo?: Seo; description?: string; image?: string }, canonical: string): Metadata {
  const site = content.settings.seo;
  const title = page.seo?.title || page.title || undefined;
  const description = page.seo?.description || page.description || site.description;
  const image = page.seo?.ogImage || page.image || site.ogImage;
  return {
    title,
    description,
    alternates: { canonical: page.seo?.canonical || canonical },
    openGraph: { title: title ?? site.defaultTitle, description, images: image ? [{ url: image }] : undefined },
    twitter: { card: "summary_large_image", title: title ?? site.defaultTitle, description, images: image ? [image] : undefined },
  };
}

import { SITE } from "@/constants/site";
import type { StorefrontContent } from "./storefront-view";

const ROOT_PAGES = ["about", "contact"];

/**
 * Every address search engines should know, from the content visitors get: drafts, hidden, scheduled and
 * sold-out items are already gone from it. Pages for one person (bag, account, checkout) don't belong here.
 */
export function sitemapPaths({ pages, catalog, library }: StorefrontContent): string[] {
  const entries: { path: string; canonical?: string }[] = [
    { path: "/" },
    { path: "/shop" },
    ...catalog.collections.map((c) => ({ path: `/collections/${c.slug}`, canonical: c.seo.canonical })),
    ...catalog.products.map((p) => ({ path: `/product/${p.slug}`, canonical: p.seo.canonical })),
    ...pages.filter((p) => p.slug !== "home").map((p) => ({ path: ROOT_PAGES.includes(p.slug) ? `/${p.slug}` : `/p/${p.slug}`, canonical: p.seo.canonical })),
    { path: "/faq" },
    ...library.policies.map((p) => ({ path: `/${p.key}` })),
  ];
  // A page that names another address as the original is a copy, and only the original is listed.
  const isOriginal = (path: string, canonical?: string) => !canonical || new URL(canonical, SITE.url).href === new URL(path, SITE.url).href;
  return entries.filter((e) => isOriginal(e.path, e.canonical)).map((e) => e.path);
}

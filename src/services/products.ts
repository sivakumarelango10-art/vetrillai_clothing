import "server-only";
import { collectionProducts, relatedProducts } from "@/cms/catalog";
import { getContent } from "@/cms/content";
import type { Product } from "@/types";

/*
 * Product service for server components. Reads the published CMS content
 * (or the draft in admin preview) — the storefront never imports catalogue
 * data directly, so admin edits flow through after publishing.
 */

export async function getProducts(): Promise<Product[]> {
  return (await getContent()).catalog.products;
}

export async function getProductBySlug(slug: string): Promise<Product | undefined> {
  return (await getContent()).catalog.products.find((p) => p.slug === slug);
}

/** A published product without a single piece left. No list shows it, but its own address explains that. */
export async function getSoldOutBySlug(slug: string): Promise<Product | undefined> {
  return (await getContent()).soldOut?.find((p) => p.slug === slug);
}

export async function getProductSlugs(): Promise<string[]> {
  const slugs = (await getContent()).catalog.products.map((p) => p.slug);
  return slugs.length ? slugs : ["__none__"];
}

export async function getRelatedProducts(product: Product, limit = 8) {
  return relatedProducts((await getContent()).catalog, product, limit);
}

export async function getCollections() {
  return (await getContent()).catalog.collections;
}

export async function getCollection(slug: string) {
  const content = await getContent();
  const collection = content.catalog.collections.find((c) => c.slug === slug);
  if (!collection) return undefined;
  return { collection, products: collectionProducts(content.catalog, slug) };
}

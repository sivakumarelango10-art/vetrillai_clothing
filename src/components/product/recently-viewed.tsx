"use client";

import { useCatalog } from "@/cms/client/site-context";
import { useUI } from "@/stores/ui";
import { useRecentlyViewed } from "@/stores/wishlist";
import { ProductRail } from "../home/product-rail";

export function RecentlyViewed({ excludeSlug }: { excludeSlug?: string }) {
  const hydrated = useUI((s) => s.hydrated);
  const slugs = useRecentlyViewed((s) => s.slugs);
  const { products } = useCatalog();
  if (!hydrated) return null;
  const list = slugs
    .filter((s) => s !== excludeSlug)
    .map((s) => products.find((p) => p.slug === s))
    .filter((p): p is NonNullable<typeof p> => Boolean(p))
    .slice(0, 8);
  if (!list.length) return null;
  return <ProductRail eyebrow="Your journey" title="Recently viewed" products={list} href="/shop" linkLabel="Continue shopping" />;
}

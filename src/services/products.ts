import { categories, collections, products } from "@/data/products";
import type { CategorySlug, Product, ProductFilters } from "@/types";

/*
 * Product service — the only module the UI uses to read catalogue data.
 * Today it reads the mock catalogue; later, replace the bodies with
 * Supabase queries (e.g. supabase.from("products").select("*, images(*)"))
 * and the components keep working unchanged.
 */

export async function getProducts(): Promise<Product[]> {
  return products;
}

export async function getProductBySlug(slug: string): Promise<Product | undefined> {
  return products.find((p) => p.slug === slug);
}

export async function getProductSlugs(): Promise<string[]> {
  return products.map((p) => p.slug);
}

export async function getFeaturedProducts(limit = 4) {
  return products.filter((p) => p.isFeatured).slice(0, limit);
}

export async function getNewArrivals(limit = 8) {
  return [...products].filter((p) => p.isNewArrival).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, limit);
}

export async function getBestsellers(limit = 8) {
  return [...products].filter((p) => p.isBestseller).sort((a, b) => b.popularity - a.popularity).slice(0, limit);
}

export async function getRelatedProducts(product: Product, limit = 4) {
  return products
    .filter((p) => p.id !== product.id)
    .map((p) => ({ p, score: (p.category === product.category ? 2 : 0) + (p.collection === product.collection ? 1 : 0) + p.popularity / 100 }))
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ p }) => p);
}

export async function getCategories() {
  return categories;
}

export async function getCollections() {
  return collections;
}

export async function getCollection(slug: string) {
  const collection = collections.find((c) => c.slug === slug);
  if (!collection) return undefined;
  return { collection, products: products.filter((p) => p.collection === slug) };
}

export function getCategoryName(slug: CategorySlug) {
  return categories.find((c) => c.slug === slug)?.name ?? slug;
}

/* Pure, synchronous helpers used by client-side filtering. */

export const effectivePrice = (p: Product) => p.salePrice ?? p.price;

export function filterAndSortProducts(list: Product[], f: ProductFilters): Product[] {
  const q = f.query.trim().toLowerCase();
  const result = list.filter((p) => {
    if (q) {
      const hay = `${p.name} ${p.subtitle} ${p.fabric} ${p.category} ${p.colors.map((c) => c.name).join(" ")}`.toLowerCase();
      if (!q.split(/\s+/).every((t) => hay.includes(t))) return false;
    }
    if (f.categories.length && !f.categories.includes(p.category)) return false;
    if (f.sizes.length && !f.sizes.some((s) => p.sizes.includes(s))) return false;
    if (f.colors.length && !p.colors.some((c) => f.colors.includes(colorFamily(c.name)))) return false;
    const price = effectivePrice(p);
    if (price < f.priceRange[0] || price > f.priceRange[1]) return false;
    if (f.availability === "in_stock" && p.stockStatus === "out_of_stock") return false;
    return true;
  });

  const sorted = [...result];
  switch (f.sort) {
    case "newest":
      sorted.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      break;
    case "price-asc":
      sorted.sort((a, b) => effectivePrice(a) - effectivePrice(b));
      break;
    case "price-desc":
      sorted.sort((a, b) => effectivePrice(b) - effectivePrice(a));
      break;
    case "popular":
      sorted.sort((a, b) => b.popularity - a.popularity);
      break;
    default:
      sorted.sort((a, b) => Number(b.isFeatured) - Number(a.isFeatured) || b.popularity - a.popularity);
  }
  return sorted;
}

/** Colour families used by the filter UI. */
export const COLOR_FAMILIES = [
  { name: "Black", hex: "#1d1a18" },
  { name: "Grey", hex: "#9c968f" },
  { name: "Yellow", hex: "#d6a521" },
  { name: "Pink", hex: "#e2759c" },
  { name: "Purple", hex: "#5a4458" },
];

export function colorFamily(colorName: string) {
  const n = colorName.toLowerCase();
  if (n.includes("noir") || n.includes("midnight")) return "Black";
  if (n.includes("grey") || n.includes("charcoal")) return "Grey";
  if (n.includes("marigold")) return "Yellow";
  if (n.includes("rose")) return "Pink";
  if (n.includes("plum")) return "Purple";
  return "Other";
}

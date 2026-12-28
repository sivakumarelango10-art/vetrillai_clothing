import type { BadgeSettings, Catalog, CmsProduct, SectionSettingsMap } from "./schema";

/* Pure catalogue helpers shared by server pages, client components and the admin. */

export type ProductLike = CmsProduct;

export const effectivePrice = (p: Pick<CmsProduct, "price" | "salePrice">) => (p.salePrice && p.salePrice < p.price ? p.salePrice : p.price);

export function discountPercent(price: number, salePrice?: number) {
  if (!salePrice || salePrice >= price) return 0;
  return Math.round(((price - salePrice) / price) * 100);
}

/** Total stock and stock status, derived from variants when they exist. */
export function deriveStock<T extends Pick<CmsProduct, "stock" | "variants" | "stockStatus">>(p: T, lowThreshold = 10): T {
  const stock = p.variants.length ? p.variants.reduce((n, v) => n + v.stock, 0) : p.stock;
  const stockStatus = stock <= 0 ? "out_of_stock" : stock < lowThreshold ? "low_stock" : "in_stock";
  return { ...p, stock, stockStatus };
}

/** Pieces left for one size and colour. Products without variants share one number. */
export function availableFor(p: Pick<CmsProduct, "stock" | "variants" | "sizes">, size: string, color: string) {
  if (!(p.sizes as string[]).includes(size)) return 0;
  if (!p.variants.length) return Math.max(0, p.stock);
  return Math.max(0, p.variants.find((v) => v.size === size && (v.color || "Default") === color)?.stock ?? 0);
}

/** The first colour that still has this size, for quick add. */
export function colorInStock(p: Pick<CmsProduct, "stock" | "variants" | "sizes" | "colors">, size: string) {
  const colors = p.colors.length ? p.colors.map((c) => c.name) : ["Default"];
  return colors.find((c) => availableFor(p, size, c) > 0) ?? null;
}

const ORDER = ["XXS", "XS", "S", "M", "L", "XL", "XXL", "XXXL", "2XL", "3XL", "4XL", "5XL", "6XL"];
/** XS to 6XL first, then numbers from small to large, then anything else by name. */
export function sortSizes(sizes: string[]): string[] {
  const rank = (s: string) => (ORDER.includes(s) ? ORDER.indexOf(s) : /^\d/.test(s) ? 100 + parseFloat(s) : Infinity);
  return [...new Set(sizes)].sort((a, b) => (rank(a) === rank(b) ? a.localeCompare(b) : rank(a) - rank(b)));
}

export function categoryName(catalog: Pick<Catalog, "categories">, slug: string) {
  return catalog.categories.find((c) => c.slug === slug)?.name ?? slug.replace(/-/g, " ");
}

export function collectionProducts(catalog: Catalog, slug: string) {
  const col = catalog.collections.find((c) => c.slug === slug);
  if (!col) return [];
  const byId = new Map(catalog.products.map((p) => [p.id, p]));
  return col.productIds.map((id) => byId.get(id)).filter((p): p is CmsProduct => Boolean(p));
}

/** Products for a CMS product section. */
export function productsForSection(catalog: Catalog, s: Pick<SectionSettingsMap["products"], "source" | "productIds" | "collection" | "category" | "limit">) {
  const all = catalog.products;
  let list: CmsProduct[];
  switch (s.source) {
    case "manual": {
      const byId = new Map(all.map((p) => [p.id, p]));
      list = s.productIds.map((id) => byId.get(id)).filter((p): p is CmsProduct => Boolean(p));
      break;
    }
    case "collection":
      list = collectionProducts(catalog, s.collection);
      break;
    case "category":
      list = all.filter((p) => p.category === s.category);
      break;
    case "bestsellers":
      list = all.filter((p) => p.isBestseller).sort((a, b) => b.popularity - a.popularity);
      break;
    case "trending":
      list = all.filter((p) => p.labels.includes("trending") || p.popularity >= 85).sort((a, b) => b.popularity - a.popularity);
      break;
    case "featured":
      list = all.filter((p) => p.isFeatured);
      break;
    case "sale":
      list = all.filter((p) => discountPercent(p.price, p.salePrice) > 0);
      break;
    default:
      list = all.filter((p) => p.isNewArrival).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }
  return list.slice(0, s.limit);
}

export function relatedProducts(catalog: Catalog, product: CmsProduct, limit = 8) {
  const inSameCollection = new Set(catalog.collections.filter((c) => c.productIds.includes(product.id)).flatMap((c) => c.productIds));
  return catalog.products
    .filter((p) => p.id !== product.id)
    .map((p) => ({ p, score: (p.category === product.category ? 2 : 0) + (inSameCollection.has(p.id) ? 1 : 0) + p.popularity / 100 }))
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ p }) => p);
}

/* ------------------------------------------------------------------ */
/* Colour families (derived from swatch hex, not names)                */
/* ------------------------------------------------------------------ */

const FAMILY_HEX: Record<string, string> = {
  Black: "#1d1a18",
  White: "#f4f1ea",
  Grey: "#9c968f",
  Beige: "#d9c6a5",
  Brown: "#7a5236",
  Red: "#b4362c",
  Pink: "#e2759c",
  Orange: "#e08a3c",
  Yellow: "#d6a521",
  Green: "#4f7a45",
  Blue: "#3b5c9b",
  Purple: "#5a4458",
};

export function colorFamily(hex: string) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m) return "Other";
  const n = parseInt(m[1], 16);
  const r = ((n >> 16) & 255) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  let h = 0;
  if (d) {
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  if (l < 0.18) return "Black";
  if (s < 0.12) return l > 0.85 ? "White" : "Grey";
  if (l > 0.78 && s < 0.45) return h >= 20 && h <= 60 ? "Beige" : h >= 300 || h < 20 ? "Pink" : "White";
  if (h < 15 || h >= 345) return l > 0.6 ? "Pink" : "Red";
  if (h < 40) return l < 0.4 ? "Brown" : "Orange";
  if (h < 65) return "Yellow";
  if (h < 170) return "Green";
  if (h < 255) return "Blue";
  if (h < 300) return "Purple";
  return l > 0.55 ? "Pink" : "Purple";
}

export function colorFamiliesIn(products: CmsProduct[]) {
  const names = new Set<string>(products.flatMap((p) => p.colors.map((c) => colorFamily(c.hex))));
  return Object.entries(FAMILY_HEX)
    .filter(([n]) => names.has(n))
    .map(([name, hex]) => ({ name, hex }));
}

/* ------------------------------------------------------------------ */
/* Badges                                                              */
/* ------------------------------------------------------------------ */

export type BadgeKind = keyof BadgeSettings["styles"];
export interface ResolvedBadge {
  kind: BadgeKind | "custom";
  label: string;
  bg: string;
  fg: string;
}

/** Badge priority: Out of stock › Product-specific › Sale › Limited › Exclusive › New › Trending › Bestseller. */
export function resolveBadges(product: CmsProduct, settings: BadgeSettings, nowMs?: number): ResolvedBadge[] {
  const st = settings.styles;
  const make = (kind: BadgeKind, vars: Record<string, string | number> = {}): ResolvedBadge | null => {
    const s = st[kind];
    if (!s.enabled) return null;
    const label = Object.entries(vars).reduce((t, [k, v]) => t.replaceAll(`{${k}}`, String(v)), s.text);
    return { kind, label, bg: s.bg, fg: s.fg };
  };
  if (product.stockStatus === "out_of_stock") return [make("sold_out")].filter(Boolean) as ResolvedBadge[];
  const out: (ResolvedBadge | null)[] = [];
  if (product.customBadge.text) out.push({ kind: "custom", label: product.customBadge.text, bg: product.customBadge.bg, fg: product.customBadge.fg });
  const off = discountPercent(product.price, product.salePrice);
  if (off) out.push(make("sale", { percent: off }));
  if (product.labels.includes("limited")) out.push(make("limited"));
  if (product.labels.includes("exclusive")) out.push(make("exclusive"));
  const autoNew = settings.autoNewDays > 0 && nowMs !== undefined && nowMs - Date.parse(product.createdAt) < settings.autoNewDays * 86400000;
  if (product.isNewArrival || autoNew) out.push(make("new"));
  if (product.labels.includes("trending")) out.push(make("trending"));
  if (product.isBestseller) out.push(make("bestseller"));
  return out.filter(Boolean) as ResolvedBadge[];
}

export function lowStockBadge(product: CmsProduct, settings: BadgeSettings): ResolvedBadge | null {
  if (product.stockStatus !== "low_stock" || !settings.styles.low_stock.enabled) return null;
  const s = settings.styles.low_stock;
  return { kind: "low_stock", label: s.text.replaceAll("{stock}", String(product.stock)), bg: s.bg, fg: s.fg };
}

/* ------------------------------------------------------------------ */
/* Filtering                                                           */
/* ------------------------------------------------------------------ */

export type SortOption = "featured" | "newest" | "price-asc" | "price-desc" | "popular";
export interface ProductFilters {
  query: string;
  categories: string[];
  sizes: string[];
  colors: string[];
  priceRange: [number, number];
  availability: "all" | "in_stock";
  sort: SortOption;
}

export function priceBounds(products: CmsProduct[]): [number, number] {
  const max = Math.max(1000, ...products.map((p) => p.price));
  return [0, Math.ceil(max / 500) * 500];
}

export function filterAndSortProducts(list: CmsProduct[], f: ProductFilters): CmsProduct[] {
  const q = f.query.trim().toLowerCase();
  const result = list.filter((p) => {
    if (q) {
      const hay = `${p.name} ${p.subtitle} ${p.fabric} ${p.category} ${p.tags.join(" ")} ${p.colors.map((c) => c.name).join(" ")}`.toLowerCase();
      if (!q.split(/\s+/).every((t) => hay.includes(t))) return false;
    }
    if (f.categories.length && !f.categories.includes(p.category)) return false;
    if (f.sizes.length && !f.sizes.some((s) => (p.sizes as string[]).includes(s))) return false;
    if (f.colors.length && !p.colors.some((c) => f.colors.includes(colorFamily(c.hex)))) return false;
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

/** Puts live stock into products. Rows that don't exist yet keep the starting number typed in the editor. */
export function withStock<T extends Pick<CmsProduct, "id" | "stock" | "variants">>(products: T[], stock: Record<string, number>): T[] {
  return products.map((p) => ({ ...p, stock: stock[p.id] ?? p.stock, variants: p.variants.map((v) => ({ ...v, stock: stock[`${p.id}:${v.id}`] ?? v.stock })) }));
}

import { sortSizes } from "./catalog";
import { SIZE, newId, type CmsProduct } from "./schema";

/* Sizes and the stock kept for each of them. Pure helpers for the product editor and Inventory. */

type Options = Pick<CmsProduct, "sizes" | "colors" | "variants">;
type Variant = CmsProduct["variants"][number];

export const MAX_STOCK = 100_000;
/** Sizes × colours one product can have (see `variants` in the schema). */
export const MAX_VARIANTS = 120;

/** "s, m, 32" → S, M, 32. `wrong` holds what can't be a size. */
export function parseSizes(text: string): { sizes: string[]; wrong: string[] } {
  const all = text.split(",").map((s) => s.trim().replace(/\s+/g, " ").toUpperCase()).filter(Boolean);
  const ok = (s: string) => SIZE.test(s);
  return { sizes: [...new Set(all.filter(ok))], wrong: all.filter((s) => !ok(s)) };
}

/** What was typed into a stock box as a whole number, never below 0. An empty box stays empty. */
export function cleanStock(text: string): string {
  if (text.includes("-")) return "0";
  const digits = text.split(".")[0].replace(/\D/g, "");
  return digits && String(Math.min(MAX_STOCK, Number(digits)));
}

const combos = (sizes: string[], colors: { name: string }[]) => sizes.flatMap((size) => (colors.length ? colors.map((c) => c.name) : [""]).map((color) => ({ size, color })));

/** Gives every size (and colour) its own number. A total shared until now is divided as evenly as it goes. */
export function stockPerSize(p: Options, total: number): Variant[] {
  if (p.variants.length) return p.variants;
  const all = combos(p.sizes, p.colors).slice(0, MAX_VARIANTS);
  const pieces = Math.max(0, Math.floor(total));
  return all.map((c, i) => ({ id: newId("var"), ...c, sku: "", stock: Math.floor(pieces / all.length) + (i < pieces % all.length ? 1 : 0) }));
}

/** New sizes or colours for a product. What stays keeps its stock and SKU; what is new starts at 0. `total` is the number shared until now. */
export function withOptions(p: Options, next: Partial<Pick<CmsProduct, "sizes" | "colors">>, total: number): Options {
  const sizes = sortSizes(next.sizes ?? p.sizes);
  const colors = next.colors ?? p.colors;
  // The first colour takes over the stock of a product that had none, and the other way round.
  const from = p.colors[0]?.name ?? "";
  const to = colors[0]?.name ?? "";
  const renamed = !p.colors.length || !colors.length;
  const have = stockPerSize(p, total).map((v) => (renamed && v.color === from ? { ...v, color: to } : v));
  const variants = combos(sizes, colors)
    .slice(0, MAX_VARIANTS)
    .map((c) => have.find((v) => v.size === c.size && v.color === c.color) ?? { id: newId("var"), ...c, sku: "", stock: 0 });
  return { sizes, colors, variants };
}

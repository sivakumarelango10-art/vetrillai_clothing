import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { withStock } from "@/cms/catalog";
import type { SiteContent } from "@/cms/schema";
import type { Review, ReviewSummary } from "@/types";
import { dbConfigured, must, serverDb } from "./db";

/* Numbers that change without publishing: stock and reviews. Cached separately from the website content. */

export const INVENTORY_TAG = "inventory";
export const REVIEWS_TAG = "reviews";

/** Every read is paged: the API returns at most 1000 rows at a time. */
async function all<T>(what: string, page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += 1000) {
    const got = must(await page(from, from + 999), what);
    rows.push(...got);
    if (got.length < 1000) return rows;
  }
}

/** Live quantities by stock row: the product id when sizes share one number, otherwise "productId:variantId". */
export async function readStock(): Promise<Record<string, number>> {
  const rows = await all<{ id: string; quantity: number }>("stock", (a, b) => serverDb().from("product_inventory").select("id, quantity").order("id").range(a, b));
  return Object.fromEntries(rows.map((r) => [r.id, r.quantity]));
}

async function cachedStock() {
  "use cache";
  cacheTag(INVENTORY_TAG);
  cacheLife({ stale: 300, revalidate: 300, expire: 900 });
  return readStock();
}

async function cachedRatings(): Promise<Record<string, { rating: number; reviews: number }>> {
  "use cache";
  cacheTag(REVIEWS_TAG);
  cacheLife("hours");
  const rows = must(await serverDb().rpc("product_ratings"), "ratings") as { product_id: string; rating: number; reviews: number }[];
  return Object.fromEntries(rows.map((r) => [r.product_id, { rating: Number(r.rating), reviews: Number(r.reviews) }]));
}

/** Adds live stock and real ratings. Without a database the content is returned as it is, minus ratings nobody gave. */
export async function withLiveData(content: SiteContent): Promise<SiteContent> {
  let products = content.catalog.products.map((p) => ({ ...p, rating: 0, reviewCount: 0 }));
  if (dbConfigured()) {
    const [stock, ratings] = await Promise.all([cachedStock(), cachedRatings()]);
    products = withStock(products, stock).map((p) => ({ ...p, rating: ratings[p.id]?.rating ?? 0, reviewCount: ratings[p.id]?.reviews ?? 0 }));
  }
  return { ...content, catalog: { ...content.catalog, products } };
}

const toReview = (r: { id: string; author_name: string; rating: number; title: string; body: string; size: string; verified: boolean; created_at: string }): Review => ({ id: r.id, author: r.author_name, rating: r.rating, title: r.title, body: r.body, size: r.size, verified: r.verified, date: r.created_at });

/** Approved reviews of one product. */
export async function getReviews(productId: string): Promise<ReviewSummary> {
  "use cache";
  cacheTag(REVIEWS_TAG);
  cacheLife("hours");
  if (!dbConfigured()) return { reviews: [], distribution: [0, 0, 0, 0, 0] };
  const db = serverDb();
  const approved = () => db.from("product_reviews").select("rating", { count: "exact", head: true }).eq("product_id", productId).eq("status", "approved");
  const [list, ...counts] = await Promise.all([
    db.from("product_reviews").select("id, author_name, rating, title, body, size, verified, created_at").eq("product_id", productId).eq("status", "approved").order("created_at", { ascending: false }).limit(50),
    ...[1, 2, 3, 4, 5].map((n) => approved().eq("rating", n)),
  ]);
  for (const c of counts) if (c.error) throw new Error(`review counts: ${c.error.message}`);
  return { reviews: must(list, "reviews").map(toReview), distribution: counts.map((c) => c.count ?? 0) as ReviewSummary["distribution"] };
}

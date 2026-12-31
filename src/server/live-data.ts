import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { withStock } from "@/cms/catalog";
import type { SiteContent } from "@/cms/schema";
import type { Review, ReviewSummary } from "@/types";
import { STARTING_FOLLOWERS } from "@/lib/followers";
import { dbConfigured, must, notMigrated, serverDb } from "./db";

/* Numbers that change without publishing: stock, reviews and Instagram followers. Cached separately from the website content. */

export const INVENTORY_TAG = "inventory";
export const REVIEWS_TAG = "reviews";
export const INSTAGRAM_TAG = "instagram";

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

async function cachedFollowers(): Promise<number> {
  "use cache";
  cacheTag(INSTAGRAM_TAG);
  cacheLife("hours");
  const { data, error } = await serverDb().from("instagram_sync").select("follower_count").eq("id", true).maybeSingle();
  if (error && !notMigrated(error)) throw new Error(`followers: ${error.message}`);
  return data?.follower_count ?? STARTING_FOLLOWERS;
}

/** The last number this server read, for when the database can't be reached. */
let lastFollowers = STARTING_FOLLOWERS;

/** The follower count saved by the last successful sync (src/server/instagram.ts). Never asks Instagram itself. */
export async function getFollowers(): Promise<number> {
  if (!dbConfigured()) return lastFollowers;
  try {
    lastFollowers = await cachedFollowers();
  } catch (e) {
    console.error("[store] follower count unavailable; showing the last one", e);
  }
  return lastFollowers;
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

const SHOWN = 50;

/** Approved reviews of one product: one query, or two when it has more than a page of them. */
export async function getReviews(productId: string): Promise<ReviewSummary> {
  "use cache";
  cacheTag(REVIEWS_TAG);
  cacheLife("hours");
  if (!dbConfigured()) return { reviews: [], distribution: [0, 0, 0, 0, 0] };
  const db = serverDb();
  const mine = () => db.from("product_reviews");
  const list = must(await mine().select("id, author_name, rating, title, body, size, verified, created_at").eq("product_id", productId).eq("status", "approved").order("created_at", { ascending: false }).limit(SHOWN), "reviews");
  // The stars of everything: already in hand unless there are more reviews than the page shows.
  const stars = list.length < SHOWN ? list : await all<{ rating: number }>("review ratings", (a, b) => mine().select("rating").eq("product_id", productId).eq("status", "approved").order("id").range(a, b));
  const distribution: ReviewSummary["distribution"] = [0, 0, 0, 0, 0];
  for (const { rating } of stars) distribution[rating - 1]++;
  return { reviews: list.map(toReview), distribution };
}

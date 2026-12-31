import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { draftMode } from "next/headers";
import { getFollowers, withLiveData } from "@/server/live-data";
import { getRepository } from "./repository";
import { siteContentSchema, type SiteContent } from "./schema";
import { buildSeedContent, seedHelpContent } from "./seed";
import { forStorefront, type StorefrontContent } from "./storefront-view";

export { INSTAGRAM_TAG, INVENTORY_TAG, REVIEWS_TAG } from "@/server/live-data";
export const CMS_TAG = "cms";

/** Validates a stored document. Returns null when it can't be used at all. */
export function parseStoredContent(raw: unknown): SiteContent | null {
  // FAQ and policies moved into the CMS later: fill them in for older documents.
  const doc = raw as { library?: Record<string, unknown> };
  const parsed = siteContentSchema.safeParse({ ...doc, library: { ...seedHelpContent(), ...doc.library } });
  if (parsed.success) return parsed.data as SiteContent;
  console.error("[cms] stored content failed validation", parsed.error.issues.slice(0, 5));
  return null;
}

/** Last document this server rendered successfully — used if storage becomes unreachable. */
let lastGood: SiteContent | null = null;

/**
 * Content for the storefront. Published content is cached and tagged `cms`
 * (publishing calls updateTag). In Draft Mode — enabled only for signed-in
 * admins via /api/preview — the cache is bypassed and the draft is returned.
 */
export async function getSiteContent(): Promise<{ content: StorefrontContent; preview: boolean }> {
  "use cache";
  cacheTag(CMS_TAG);
  // Publishing invalidates immediately; the short lifetime lets schedules and campaigns start and end on time.
  cacheLife({ stale: 300, revalidate: 300, expire: 900 });
  const { isEnabled } = await draftMode();
  const repo = getRepository();
  let content: SiteContent;
  try {
    const doc = isEnabled ? ((await repo.getDraft()) ?? (await repo.getPublished())) : await repo.getPublished();
    content = doc ? (parseStoredContent(doc.content) ?? lastGood ?? buildSeedContent()) : buildSeedContent();
    if (!isEnabled) lastGood = content;
  } catch (e) {
    console.error("[cms] could not read content — serving the last known version", e);
    content = lastGood ?? buildSeedContent();
  }
  try {
    // Stock and ratings are cached under their own tags; those tags also refresh this entry.
    content = await withLiveData(content);
  } catch (e) {
    console.error("[store] live stock unavailable; showing the published numbers (checkout still checks the real ones)", e);
  }
  return { content: { ...forStorefront(content, { preview: isEnabled, now: Date.now() }), followers: await getFollowers() }, preview: isEnabled };
}

/** Convenience accessor for server components that only need the content. */
export async function getContent() {
  return (await getSiteContent()).content;
}

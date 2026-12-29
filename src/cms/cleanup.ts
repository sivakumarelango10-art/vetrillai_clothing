import "server-only";
import { uploadsIn } from "./media-usage";
import { getRepository } from "./repository";

/**
 * Deletes the uploaded files among `urls` that nothing needs any more: not the draft, not the live site and
 * not an order (customers keep seeing what they bought). Returns the deleted urls.
 */
export async function deleteUnused(urls: Iterable<string>, actor: { id: string; email: string }): Promise<string[]> {
  const candidates = [...new Set(urls)];
  if (!candidates.length) return [];
  const repo = getRepository();
  if (!repo.writable) return [];
  const [draft, published, ordered, media] = await Promise.all([repo.getDraft(), repo.getPublished(), repo.inOrders(candidates), repo.listMedia()]);
  const needed = uploadsIn(draft?.content, published?.content);
  const files = media.filter((m) => candidates.includes(m.url) && !needed.has(m.url) && !ordered.includes(m.url));
  for (const f of files) await repo.deleteMedia(f.id);
  if (files.length) await repo.audit({ actor: actor.email, actorId: actor.id, action: "media.delete", detail: files.map((f) => f.name).join(", ").slice(0, 2000) });
  return files.map((f) => f.url);
}

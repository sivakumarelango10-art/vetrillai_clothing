import "server-only";
import { parseStoredContent } from "./content";
import { getRepository, RepositoryError } from "./repository";
import type { DocumentMeta, SiteContent } from "./schema";
import { buildSeedContent } from "./seed";

/* What the website editor starts from. Callers check the administrator role first. */

export interface EditorSnapshot {
  content: SiteContent;
  draftMeta: DocumentMeta;
  publishedMeta: DocumentMeta | null;
  hasUnpublishedChanges: boolean;
  storage: { kind: string; writable: boolean; description: string };
}

export async function snapshot(): Promise<EditorSnapshot> {
  const repo = getRepository();
  const [draft, published] = await Promise.all([repo.getDraft(), repo.getPublished()]);
  const base = draft ?? published;
  // Never open the editor on defaults when a stored draft is unreadable: saving would overwrite it.
  const content = base ? parseStoredContent(base.content) : buildSeedContent();
  if (!content) throw new RepositoryError("The saved draft can't be read by this version of the CMS. Nothing was changed.", "invalid");
  return {
    content,
    draftMeta: base?.meta ?? { revision: 0, updatedAt: "", updatedBy: "" },
    publishedMeta: published?.meta ?? null,
    hasUnpublishedChanges: !published || JSON.stringify(draft?.content ?? published.content) !== JSON.stringify(published.content),
    storage: { kind: repo.kind, writable: repo.writable, description: repo.description },
  };
}

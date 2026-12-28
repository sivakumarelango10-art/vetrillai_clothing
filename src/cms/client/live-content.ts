import { sectionSchema, siteContentSchema, type CmsPage, type SiteContent } from "../schema";

/* Reads the unsaved changes the admin editor sends to the preview. Loaded in the preview only:
   the content schemas are large and visitors never need them. */

/**
 * While an admin is typing, a section can be briefly invalid (half a link, say).
 * Keep showing its last valid version instead of making it vanish.
 */
function keepValidSections(raw: unknown, previous: SiteContent | null): unknown {
  const doc = raw as SiteContent;
  if (!Array.isArray(doc?.pages)) return raw;
  const known = new Map((previous?.pages ?? []).flatMap((p) => p.sections.map((s) => [s.id, s] as const)));
  const pages = doc.pages.map((p: CmsPage) => ({ ...p, sections: (p.sections ?? []).map((s) => (sectionSchema.safeParse(s).success ? s : (known.get(s.id) ?? s))) }));
  return { ...doc, pages };
}

export function readLiveContent(raw: unknown, current: SiteContent | null): SiteContent | null {
  const parsed = siteContentSchema.safeParse(keepValidSections(raw, current));
  return parsed.success ? (parsed.data as SiteContent) : current;
}

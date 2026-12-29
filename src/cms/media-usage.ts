/* Which uploaded files a website document uses. */

/** Files uploaded in the admin, in Supabase or in public/uploads. Photos that ship with the site are not uploads. */
const isUpload = (v: string) => v.startsWith("/uploads/") || v.includes("/storage/v1/object/public/");

export function uploadsIn(...documents: unknown[]): Set<string> {
  const found = new Set<string>();
  const walk = (v: unknown) => {
    if (typeof v === "string") {
      if (isUpload(v)) found.add(v);
    } else if (v && typeof v === "object") Object.values(v).forEach(walk);
  };
  documents.forEach(walk);
  return found;
}

/** The document without files that were deleted: those photos leave their list, a single picture becomes empty. */
export function withoutFiles<T>(document: T, gone: ReadonlySet<string>): T {
  const isGone = (v: unknown) => typeof v === "string" && gone.has(v);
  const clean = (v: unknown): unknown => {
    if (Array.isArray(v)) return v.filter((x) => !isGone(x) && !isGone((x as { src?: unknown } | null)?.src)).map(clean);
    if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, clean(x)]));
    return isGone(v) ? "" : v;
  };
  return gone.size ? (clean(document) as T) : document;
}

import "server-only";
import { FileRepository } from "./file";
import { SupabaseRepository } from "./supabase";
import type { ContentRepository } from "./types";

export * from "./types";

let instance: ContentRepository | null = null;

/**
 * Picks the storage backend:
 *  1. Supabase when SUPABASE_URL + SUPABASE_SECRET_KEY (or the older SUPABASE_SERVICE_ROLE_KEY) are set.
 *  2. Read-only files on Vercel (or CMS_STORAGE=readonly) — reads committed content/, refuses writes.
 *  3. Local writable files otherwise (development / self-hosting).
 */
export function getRepository(): ContentRepository {
  if (instance) return instance;
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (url && key) instance = new SupabaseRepository(url, key, process.env.SUPABASE_MEDIA_BUCKET || "media");
  else if (process.env.VERCEL || process.env.CMS_STORAGE === "readonly") instance = new FileRepository(false);
  else instance = new FileRepository(true);
  return instance;
}

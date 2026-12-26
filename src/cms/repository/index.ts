import "server-only";
import { supabaseSecret, supabaseUrl } from "@/server/db";
import { FileRepository } from "./file";
import { SupabaseRepository } from "./supabase";
import type { ContentRepository } from "./types";

export * from "./types";

let instance: ContentRepository | null = null;

/**
 * Picks the storage backend:
 *  1. Supabase when its address and secret key are set (see server/db.ts).
 *  2. Read-only files on Vercel (or CMS_STORAGE=readonly) — reads committed content/, refuses writes.
 *  3. Local writable files otherwise (development / self-hosting).
 */
export function getRepository(): ContentRepository {
  if (instance) return instance;
  const url = supabaseUrl();
  const key = supabaseSecret();
  if (url && key) instance = new SupabaseRepository(url, key, process.env.SUPABASE_MEDIA_BUCKET || "media");
  else if (process.env.VERCEL || process.env.CMS_STORAGE === "readonly") instance = new FileRepository(false);
  else instance = new FileRepository(true);
  return instance;
}

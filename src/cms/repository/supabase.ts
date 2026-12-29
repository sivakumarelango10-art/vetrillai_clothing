import "server-only";
import { randomUUID } from "node:crypto";
import { redact } from "@/server/log";
import { allKeys, mediaKey, sizeKey } from "../media";
import type { SiteContent, VersionSummary } from "../schema";
import { RepositoryError, type AuditEntry, type ContentRepository, type MediaAsset, type MediaUpload, type StoredDocument } from "./types";

/*
 * Supabase repository (PostgREST + Storage REST APIs, server-side only).
 * Requires the tables, functions and bucket from supabase/migrations/ and:
 *   NEXT_PUBLIC_SUPABASE_URL                    (or SUPABASE_URL)
 *   SUPABASE_SECRET_KEY                         (server env only — never NEXT_PUBLIC_)
 *   SUPABASE_MEDIA_BUCKET                       (optional, default "media")
 * The secret key never reaches the browser: this module is server-only and
 * every caller is an authorised server action / route handler.
 */

type Row<T> = T & Record<string, unknown>;

function fromRow(r: MediaAsset): MediaAsset {
  const { created_at, created_by, ...asset } = r as MediaAsset & { created_at: string; created_by: string };
  return { ...asset, createdAt: created_at, createdBy: created_by };
}

export class SupabaseRepository implements ContentRepository {
  readonly kind = "supabase" as const;
  readonly writable = true;
  readonly description = "Supabase (PostgreSQL + Storage)";
  private url: string;
  private key: string;
  private bucket: string;

  constructor(url: string, serviceKey: string, bucket = "media") {
    this.url = url.replace(/\/$/, "");
    this.key = serviceKey;
    this.bucket = bucket;
  }

  private async rest<T>(pathAndQuery: string, init: RequestInit = {}): Promise<T> {
    const res = await fetch(`${this.url}/rest/v1/${pathAndQuery}`, {
      signal: AbortSignal.timeout(15_000),
      ...init,
      cache: "no-store",
      headers: { apikey: this.key, Authorization: `Bearer ${this.key}`, "Content-Type": "application/json", Prefer: "return=representation", ...(init.headers ?? {}) },
    });
    if (res.status === 409) throw new RepositoryError("Someone else saved changes since you opened the editor. Reload to get the latest draft.", "conflict");
    if (!res.ok) {
      console.error(`[cms] Supabase error ${res.status} on ${pathAndQuery.split("?")[0]}`, redact(await res.text()));
      throw new RepositoryError(`The database rejected the request (${res.status}). Nothing was changed.`, "storage");
    }
    const body = await res.text();
    return (body ? JSON.parse(body) : null) as T;
  }

  private async doc(kind: "draft" | "published"): Promise<StoredDocument | null> {
    const rows = await this.rest<Row<{ content: SiteContent; revision: number; updated_at: string; updated_by: string }>[]>(`cms_documents?id=eq.${kind}&select=*`);
    const r = rows[0];
    return r ? { content: r.content, meta: { revision: r.revision, updatedAt: r.updated_at, updatedBy: r.updated_by } } : null;
  }

  getPublished() {
    return this.doc("published");
  }
  getDraft() {
    return this.doc("draft");
  }

  async saveDraft(content: SiteContent, actor: string, expectedRevision: number) {
    // Optimistic concurrency enforced in SQL by cms_save_draft().
    const rows = await this.rest<Row<{ revision: number; updated_at: string }>[]>("rpc/cms_save_draft", {
      method: "POST",
      body: JSON.stringify({ p_content: content, p_actor: actor, p_expected_revision: expectedRevision }),
    });
    const r = Array.isArray(rows) ? rows[0] : (rows as unknown as Row<{ revision: number; updated_at: string }>);
    return { content, meta: { revision: r.revision, updatedAt: r.updated_at, updatedBy: actor } };
  }

  async publish(actor: string, note: string, actorId?: string) {
    // Single transaction in SQL: copy draft → published and insert a version row.
    const rows = await this.rest<Row<{ id: string; published_at: string; revision: number }>[]>("rpc/cms_publish", { method: "POST", body: JSON.stringify({ p_actor: actor, p_note: note, p_actor_id: actorId ?? null }) });
    const v = rows?.[0];
    if (!v) throw new RepositoryError("Nothing to publish yet.", "not_found");
    return { id: v.id, publishedAt: v.published_at, publishedBy: actor, note, revision: v.revision } satisfies VersionSummary;
  }

  async discardDraft(actor: string) {
    if (!(await this.getPublished())) throw new RepositoryError("There is no published version to revert to.", "not_found");
    await this.rest("rpc/cms_discard_draft", { method: "POST", body: JSON.stringify({ p_actor: actor }) });
    const d = await this.getDraft();
    if (!d) throw new RepositoryError("Nothing to revert to.", "not_found");
    return d;
  }

  async listVersions() {
    const rows = await this.rest<Row<{ id: string; published_at: string; published_by: string; note: string; revision: number }>[]>("cms_versions?select=id,published_at,published_by,note,revision&order=published_at.desc&limit=100");
    return rows.map((r) => ({ id: r.id, publishedAt: r.published_at, publishedBy: r.published_by, note: r.note, revision: r.revision }));
  }

  async getVersion(id: string) {
    if (!/^[\w-]+$/.test(id)) return null;
    const rows = await this.rest<Row<{ content: SiteContent; revision: number; published_at: string; published_by: string }>[]>(`cms_versions?id=eq.${id}&select=*`);
    const r = rows[0];
    return r ? { content: r.content, meta: { revision: r.revision, updatedAt: r.published_at, updatedBy: r.published_by } } : null;
  }

  async listMedia() {
    // The API returns at most 1000 rows at a time.
    const rows: MediaAsset[] = [];
    for (let from = 0; ; from += 1000) {
      const got = await this.rest<MediaAsset[]>(`cms_media?select=*&order=created_at.desc,id&limit=1000&offset=${from}`);
      rows.push(...got.map(fromRow));
      if (got.length < 1000) return rows;
    }
  }

  async getMedia(id: string) {
    const rows = await this.rest<MediaAsset[]>(`cms_media?id=eq.${encodeURIComponent(id)}&select=*`);
    return rows[0] ? fromRow(rows[0]) : null;
  }

  private async store(key: string, bytes: Buffer, mime: string) {
    const res = await fetch(`${this.url}/storage/v1/object/${this.bucket}/${key}`, {
      method: "POST",
      headers: { apikey: this.key, Authorization: `Bearer ${this.key}`, "Content-Type": mime, "x-upsert": "false", "Cache-Control": "max-age=31536000" },
      body: new Uint8Array(bytes),
    });
    if (res.ok) return;
    console.error(`[cms] storage refused an upload: ${res.status}`, redact(await res.text()));
    throw new RepositoryError("The file store didn't accept this file. Please try again.", "storage");
  }

  /** Removes files from storage. Files that are already gone are fine. */
  private async unstore(keys: string[]) {
    const res = await fetch(`${this.url}/storage/v1/object/${this.bucket}`, {
      method: "DELETE",
      headers: { apikey: this.key, Authorization: `Bearer ${this.key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ prefixes: keys }),
    });
    if (!res.ok) throw new RepositoryError("The file could not be removed from storage. Nothing was deleted.", "storage");
  }

  async uploadMedia(upload: MediaUpload, actor: string) {
    const id = randomUUID();
    const key = mediaKey(`${upload.category}/${id}`, upload);
    const files = [{ key, bytes: upload.bytes }, ...upload.sizes.map((s) => ({ key: sizeKey(key, s.width), bytes: s.bytes }))];
    const url = `${this.url}/storage/v1/object/public/${this.bucket}/${key}`;
    const row = { id, url, path: key, name: upload.fileName.replace(/\.[^.]+$/, "").slice(0, 120), alt: upload.alt, category: upload.category, folder: upload.folder, mime: upload.mime, size: upload.bytes.length, width: upload.width, height: upload.height, created_by: actor };
    try {
      const stored = await Promise.allSettled(files.map((f) => this.store(f.key, f.bytes, upload.mime)));
      const refused = stored.find((r) => r.status === "rejected");
      if (refused) throw refused.reason;
      await this.rest("cms_media", { method: "POST", body: JSON.stringify(row) });
    } catch (e) {
      // Don't leave half a photo behind.
      await this.unstore(files.map((f) => f.key)).catch((x) => console.error("[cms] couldn't tidy up a failed upload", key, x));
      throw e;
    }
    return { ...row, createdAt: new Date().toISOString(), createdBy: actor } as MediaAsset;
  }

  async updateMedia(id: string, patch: Partial<Pick<MediaAsset, "name" | "alt" | "category" | "folder">>) {
    const rows = await this.rest<MediaAsset[]>(`cms_media?id=eq.${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify(patch) });
    if (!rows[0]) throw new RepositoryError("Asset not found.", "not_found");
    return fromRow(rows[0]);
  }

  async deleteMedia(id: string) {
    const rows = await this.rest<MediaAsset[]>(`cms_media?id=eq.${encodeURIComponent(id)}&select=path`);
    if (!rows[0]) throw new RepositoryError("Asset not found.", "not_found");
    await this.unstore(allKeys(rows[0].path));
    await this.rest(`cms_media?id=eq.${encodeURIComponent(id)}`, { method: "DELETE" });
  }

  async inOrders(urls: string[]) {
    const found: string[] = [];
    // A few at a time: they travel in the address of the request.
    for (let i = 0; i < urls.length; i += 20) {
      const list = urls.slice(i, i + 20).map((u) => `"${u}"`).join(",");
      found.push(...(await this.rest<{ image: string }[]>(`order_items?select=image&image=in.(${encodeURIComponent(list)})`)).map((r) => r.image));
    }
    return found;
  }

  async audit({ actor, action, detail, actorId }: Omit<AuditEntry, "id" | "at"> & { actorId?: string }) {
    await this.rest("audit_logs", { method: "POST", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ actor, action, detail, actor_id: actorId ?? null }) });
  }

  async listAudit(limit = 100) {
    const rows = await this.rest<{ id: number; actor: string; action: string; detail: string; created_at: string }[]>(`audit_logs?select=id,actor,action,detail,created_at&order=id.desc&limit=${limit}`);
    return rows.map((r) => ({ id: String(r.id), at: r.created_at, actor: r.actor, action: r.action, detail: r.detail }));
  }
}

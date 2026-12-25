import "server-only";
import { randomUUID } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import { extensionFor } from "../media";
import type { SiteContent, VersionSummary } from "../schema";
import { RepositoryError, type AuditEntry, type ContentRepository, type MediaAsset, type MediaUpload, type StoredDocument } from "./types";

/*
 * File-system repository for local development and self-hosting.
 * - Documents: content/{draft,published}.json   (atomic temp-file + rename writes)
 * - Versions:  content/versions/<id>.json + index.json
 * - Media:     public/uploads/<category>/<file>, metadata in content/media.json
 * Commit the content/ and public/uploads/ folders to ship published changes with a deploy.
 */

const ROOT = path.join(process.cwd(), "content");
const UPLOADS = path.join(process.cwd(), "public", "uploads");

/* Files being replaced right now. New reads wait for these, because Windows can't replace a file that is open. */
const replacing = new Map<string, Promise<void>>();

async function readJson<T>(file: string): Promise<T | null> {
  await replacing.get(file)?.catch(() => {}); // a failed write is reported to the writer; the old file is still there
  try {
    return JSON.parse(await fs.readFile(file, "utf8")) as T;
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw new RepositoryError(`Could not read ${path.basename(file)}: ${(e as Error).message}`, "storage");
  }
}

async function writeJsonAtomic(file: string, data: unknown) {
  await fs.mkdir(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.${Date.now()}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(data, null, 2), "utf8");
  const job = replaceFile(tmp, file);
  replacing.set(file, job);
  try {
    await job;
  } finally {
    if (replacing.get(file) === job) replacing.delete(file);
  }
}

/** Renames over the old file, retrying for up to ~2 seconds while a reader (or a virus scanner) still has it open. */
async function replaceFile(tmp: string, file: string) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await fs.rename(tmp, file);
    } catch (e) {
      const busy = ["EPERM", "EACCES", "EBUSY"].includes((e as NodeJS.ErrnoException).code ?? "");
      if (!busy || attempt >= 40) {
        await fs.rm(tmp, { force: true });
        throw e;
      }
      await new Promise((r) => setTimeout(r, 10 + attempt * 2));
    }
  }
}

/* Read-modify-write operations run one at a time so parallel requests can't lose each other's changes. */
let queue: Promise<unknown> = Promise.resolve();
function exclusive<T>(task: () => Promise<T>): Promise<T> {
  const run = queue.then(task, task);
  queue = run.catch(() => {});
  return run;
}

const safeSegment = (s: string) => s.toLowerCase().replace(/[^a-z0-9-_]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "file";

export class FileRepository implements ContentRepository {
  readonly kind = "file" as const;
  readonly writable: boolean;
  readonly description: string;

  constructor(writable = true) {
    this.writable = writable;
    this.description = writable ? "Local files (content/ and public/uploads/)" : "Read-only snapshot (connect Supabase to edit in production)";
  }

  private ensureWritable() {
    if (!this.writable) {
      throw new RepositoryError(
        "This deployment can't save changes: its file system is read-only. Connect Supabase (see README → CMS) or edit locally and redeploy.",
        "read_only",
      );
    }
  }

  getPublished() {
    return readJson<StoredDocument>(path.join(ROOT, "published.json"));
  }

  getDraft() {
    return readJson<StoredDocument>(path.join(ROOT, "draft.json"));
  }

  async saveDraft(content: SiteContent, actor: string, expectedRevision: number) {
    this.ensureWritable();
    return exclusive(async () => {
      const current = (await this.getDraft()) ?? (await this.getPublished());
      const revision = current?.meta.revision ?? 0;
      if (expectedRevision !== revision) {
        throw new RepositoryError("Someone else saved changes since you opened the editor. Reload to get the latest draft.", "conflict");
      }
      const doc: StoredDocument = { content, meta: { updatedAt: new Date().toISOString(), updatedBy: actor, revision: revision + 1 } };
      await writeJsonAtomic(path.join(ROOT, "draft.json"), doc);
      return doc;
    });
  }

  async publish(actor: string, note: string) {
    this.ensureWritable();
    return exclusive(async () => {
      const draft = (await this.getDraft()) ?? (await this.getPublished());
      if (!draft) throw new RepositoryError("Nothing to publish yet.", "not_found");
      const now = new Date().toISOString();
      const version: VersionSummary = { id: `${now.replace(/[:.]/g, "-")}_${randomUUID().slice(0, 6)}`, publishedAt: now, publishedBy: actor, note: note.slice(0, 200), revision: draft.meta.revision };
      const published: StoredDocument = { content: draft.content, meta: { ...draft.meta, updatedAt: now, updatedBy: actor } };
      // 1) snapshot the version, 2) swap published atomically, 3) update the index.
      // If step 2 fails the previous published.json is untouched.
      await writeJsonAtomic(path.join(ROOT, "versions", `${version.id}.json`), published);
      await writeJsonAtomic(path.join(ROOT, "published.json"), published);
      const index = (await readJson<VersionSummary[]>(path.join(ROOT, "versions", "index.json"))) ?? [];
      await writeJsonAtomic(path.join(ROOT, "versions", "index.json"), [version, ...index].slice(0, 100));
      return version;
    });
  }

  async discardDraft(actor: string) {
    this.ensureWritable();
    return exclusive(async () => {
      const published = await this.getPublished();
      if (!published) throw new RepositoryError("There is no published version to revert to.", "not_found");
      const current = await this.getDraft();
      const doc: StoredDocument = { content: published.content, meta: { updatedAt: new Date().toISOString(), updatedBy: actor, revision: (current?.meta.revision ?? published.meta.revision) + 1 } };
      await writeJsonAtomic(path.join(ROOT, "draft.json"), doc);
      return doc;
    });
  }

  async listVersions() {
    return (await readJson<VersionSummary[]>(path.join(ROOT, "versions", "index.json"))) ?? [];
  }

  async getVersion(id: string) {
    if (!/^[\w-]+$/.test(id)) return null;
    return readJson<StoredDocument>(path.join(ROOT, "versions", `${id}.json`));
  }

  /* ----------------------------- media ----------------------------- */

  async listMedia() {
    return (await readJson<MediaAsset[]>(path.join(ROOT, "media.json"))) ?? [];
  }

  async uploadMedia(upload: MediaUpload, actor: string) {
    this.ensureWritable();
    const ext = `.${extensionFor(upload.mime)}`;
    const original = path.parse(path.basename(upload.fileName)).name || "Untitled";
    const base = safeSegment(original);
    const id = randomUUID();
    const rel = `${upload.category}/${base}-${id.slice(0, 8)}${ext}`;
    await fs.mkdir(path.join(UPLOADS, upload.category), { recursive: true });
    await fs.writeFile(path.join(UPLOADS, rel), upload.bytes);
    const asset: MediaAsset = {
      id,
      url: `/uploads/${rel}`,
      path: rel,
      name: original.slice(0, 120),
      alt: upload.alt,
      category: upload.category,
      folder: upload.folder,
      mime: upload.mime,
      size: upload.bytes.length,
      width: upload.width,
      height: upload.height,
      createdAt: new Date().toISOString(),
      createdBy: actor,
    };
    await exclusive(async () => writeJsonAtomic(path.join(ROOT, "media.json"), [asset, ...(await this.listMedia())]));
    return asset;
  }

  async updateMedia(id: string, patch: Partial<Pick<MediaAsset, "name" | "alt" | "category" | "folder">>) {
    this.ensureWritable();
    return exclusive(async () => {
      const all = await this.listMedia();
      const idx = all.findIndex((a) => a.id === id);
      if (idx < 0) throw new RepositoryError("Asset not found.", "not_found");
      all[idx] = { ...all[idx], ...patch };
      await writeJsonAtomic(path.join(ROOT, "media.json"), all);
      return all[idx];
    });
  }

  async deleteMedia(id: string) {
    this.ensureWritable();
    await exclusive(async () => {
      const all = await this.listMedia();
      const asset = all.find((a) => a.id === id);
      if (!asset) throw new RepositoryError("Asset not found.", "not_found");
      const file = path.join(UPLOADS, asset.path);
      if (!file.startsWith(UPLOADS + path.sep)) throw new RepositoryError("Invalid asset path.", "invalid");
      await fs.rm(file, { force: true });
      await writeJsonAtomic(path.join(ROOT, "media.json"), all.filter((a) => a.id !== id));
    });
  }

  /* -------------------------- collections -------------------------- */

  async readCollection<T>(name: string) {
    if (!/^[a-z0-9-]+$/.test(name)) return null;
    return readJson<T[]>(path.join(ROOT, "data", `${name}.json`));
  }

  async writeCollection<T>(name: string, items: T[]) {
    this.ensureWritable();
    if (!/^[a-z0-9-]+$/.test(name)) throw new RepositoryError("Invalid collection.", "invalid");
    await writeJsonAtomic(path.join(ROOT, "data", `${name}.json`), items);
  }

  /* ------------------------------ audit ----------------------------- */

  async audit(entry: Omit<AuditEntry, "id" | "at">) {
    if (!this.writable) return;
    const file = path.join(ROOT, "audit.json");
    await exclusive(async () => {
      const all = (await readJson<AuditEntry[]>(file)) ?? [];
      await writeJsonAtomic(file, [{ id: randomUUID(), at: new Date().toISOString(), ...entry }, ...all].slice(0, 1000));
    });
  }

  async listAudit(limit = 100) {
    return ((await readJson<AuditEntry[]>(path.join(ROOT, "audit.json"))) ?? []).slice(0, limit);
  }
}

export const UPLOADS_DIR = UPLOADS;

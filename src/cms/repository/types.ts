import type { DocumentMeta, SiteContent, VersionSummary } from "../schema";

export interface StoredDocument {
  content: SiteContent;
  meta: DocumentMeta;
}

export const MEDIA_CATEGORIES = ["logos", "homepage", "products", "collections", "campaigns", "banners", "editorial", "other"] as const;
export type MediaCategory = (typeof MEDIA_CATEGORIES)[number];

export interface MediaAsset {
  id: string;
  url: string;
  /** Storage key (relative path in the bucket / uploads folder). */
  path: string;
  name: string;
  alt: string;
  category: MediaCategory;
  folder: string;
  mime: string;
  size: number;
  width: number;
  height: number;
  createdAt: string;
  createdBy: string;
  /** Built-in brand/product assets shipped with the site (cannot be deleted). */
  builtIn?: boolean;
}

export interface MediaUpload {
  fileName: string;
  mime: string;
  bytes: Buffer;
  width: number;
  height: number;
  /** Smaller versions, for photos. */
  sizes: { width: number; bytes: Buffer }[];
  category: MediaCategory;
  folder: string;
  alt: string;
}

export interface AuditEntry {
  id: string;
  at: string;
  actor: string;
  action: string;
  detail: string;
}

export class RepositoryError extends Error {
  constructor(
    message: string,
    public code: "read_only" | "conflict" | "not_found" | "invalid" | "storage",
  ) {
    super(message);
  }
}

export interface ContentRepository {
  readonly kind: "file" | "supabase" | "readonly";
  readonly writable: boolean;
  readonly description: string;

  getPublished(): Promise<StoredDocument | null>;
  getDraft(): Promise<StoredDocument | null>;
  /** Saves the draft. Throws `conflict` if `expectedRevision` is stale. */
  saveDraft(content: SiteContent, actor: string, expectedRevision: number): Promise<StoredDocument>;
  /** Atomically promotes the current draft to published and records a version. */
  publish(actor: string, note: string, actorId?: string): Promise<VersionSummary>;
  /** Replaces the draft with the published document. */
  discardDraft(actor: string): Promise<StoredDocument>;
  listVersions(): Promise<VersionSummary[]>;
  getVersion(id: string): Promise<StoredDocument | null>;

  listMedia(): Promise<MediaAsset[]>;
  getMedia(id: string): Promise<MediaAsset | null>;
  uploadMedia(upload: MediaUpload, actor: string): Promise<MediaAsset>;
  updateMedia(id: string, patch: Partial<Pick<MediaAsset, "name" | "alt" | "category" | "folder">>): Promise<MediaAsset>;
  deleteMedia(id: string): Promise<void>;
  /** Those of `urls` that an order shows. */
  inOrders(urls: string[]): Promise<string[]>;

  audit(entry: Omit<AuditEntry, "id" | "at"> & { actorId?: string }): Promise<void>;
  listAudit(limit?: number): Promise<AuditEntry[]>;
}

"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { toast } from "sonner";
import { dropUploadsAction } from "@/cms/actions";
import { call } from "@/lib/call";
import { errorInfo, type ApiErrorBody } from "@/lib/errors";
import type { MediaAsset, MediaCategory } from "@/cms/repository/types";
import { readAdmin } from "../store/read";
import { useEditorStore } from "./editor-store";

/* Uploads, and a small cache of the file list for the Media screen. */

let assets: MediaAsset[] | null = null;
let error: string | null = null;
let loading = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
interface MediaState {
  assets: MediaAsset[] | null;
  error: string | null;
  loading: boolean;
}
let snapshot: MediaState = { assets, error, loading };
const snap = () => snapshot;
const update = () => {
  snapshot = { assets, error, loading };
  emit();
};

export async function refreshMedia() {
  loading = true;
  update();
  const res = await readAdmin("media", null);
  loading = false;
  if (res.ok) {
    assets = res.data;
    error = null;
  } else error = res.error;
  update();
}

/** On leaving the admin panel, so the next person on this device finds nothing. */
export function forgetMedia() {
  assets = null;
  error = null;
  update();
}

/** Update the cached list in place (after an upload, edit or delete). Before it was opened there is nothing to update. */
export function patchMedia(change: (current: MediaAsset[]) => MediaAsset[]) {
  if (!assets) return;
  assets = change(assets);
  update();
}

/** The host accepts about 4.5 MB per request. */
const MAX_REQUEST = 4.3 * 1024 * 1024;
const MAX_SIDE = 1920;

/** A phone photo is 3-12 MB, and the site shows at most 1920 px: shrink it here, so only a few hundred KB travel. */
async function shrink(file: File): Promise<File> {
  if (!/^image\/(jpeg|png|webp|avif)$/.test(file.type)) return file;
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, MAX_SIDE / bitmap.width, (MAX_SIDE * 2) / bitmap.height);
    if (scale === 1 && file.size < 1024 * 1024) return file;
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const encode = (type: string) => new Promise<Blob | null>((done) => canvas.toBlob(done, type, 0.9));
    let blob = await encode("image/webp");
    // Safari can't write WebP and answers with a large PNG. JPEG is small, but has no transparency.
    if (blob?.type !== "image/webp" && file.type === "image/jpeg") blob = await encode("image/jpeg");
    return blob && blob.size < file.size ? new File([blob], file.name, { type: blob.type }) : file;
  } catch {
    return file; // the browser can't read it; the server says so if it can't either
  }
}

export type UploadResult = { ok: true; asset: MediaAsset } | { ok: false; error: string };

/** Uploads one file through the authenticated route handler. */
export async function uploadFile(original: File, category: MediaCategory, folder = ""): Promise<UploadResult> {
  const file = await shrink(original);
  const local = /^(localhost|127\.0\.0\.1)$/.test(window.location.hostname);
  if (file.size > MAX_REQUEST && !local) return { ok: false, error: `${file.name} is too large. ${file.type.startsWith("video/") ? "Videos" : "Files"} can be up to 4 MB here.` };
  const form = new FormData();
  form.set("category", category);
  form.set("folder", folder);
  form.append("files", file);
  let res: Response;
  try {
    res = await fetch("/api/cms/media", { method: "POST", body: form });
  } catch {
    return { ok: false, error: "The connection dropped during the upload. Please try again." };
  }
  // A host in front of the app can reject a large file with a page of its own instead of our answer.
  const body = (await res.json().catch(() => null)) as { assets?: MediaAsset[]; error?: ApiErrorBody["error"] } | null;
  const asset = body?.assets?.[0];
  if (!res.ok || !asset) return { ok: false, error: body?.error?.message ?? errorInfo(res.ok ? 500 : res.status).message };
  patchMedia((current) => [asset, ...current]);
  return { ok: true, asset };
}

export interface PendingUpload {
  id: number;
  name: string;
  /** Shows the photo from this device while it travels. */
  preview: string;
}
let nextId = 0;

/** Uploads several files at once. `onUploaded` gets each one as soon as it is there, in the order they were chosen. */
export function useUploads(category: MediaCategory, folder: string, onUploaded: (url: string) => void) {
  const [pending, setPending] = useState<PendingUpload[]>([]);
  const target = useRef(onUploaded);
  useEffect(() => {
    target.current = onUploaded;
  });
  const upload = async (files: File[]) => {
    const jobs = files.map((file) => ({ file, id: ++nextId, name: file.name, preview: URL.createObjectURL(file) }));
    setPending((p) => [...p, ...jobs]);
    const results: (UploadResult | undefined)[] = jobs.map(() => undefined);
    const errors: string[] = [];
    let started = 0;
    let shown = 0;
    const worker = async () => {
      while (started < jobs.length) {
        const i = started++;
        results[i] = await uploadFile(jobs[i].file, category, folder);
        for (let r = results[shown]; r; r = results[++shown]) {
          const { id, preview } = jobs[shown];
          if (r.ok) target.current(r.asset.url);
          else errors.push(r.error);
          setPending((p) => p.filter((x) => x.id !== id));
          URL.revokeObjectURL(preview);
        }
      }
    };
    await Promise.all([worker(), worker(), worker(), worker()]);
    if (errors.length) toast.error(errors.length === 1 ? "One file was not uploaded" : `${errors.length} files were not uploaded`, { description: [...new Set(errors)].join(" ") });
  };
  return { pending, upload };
}

/**
 * For a photo that was taken out of a form: deletes the file at once if it was never saved. A saved one
 * stays until the change is saved (or published, when the live store shows it); then the server deletes it.
 */
export function useDropUpload() {
  const store = useEditorStore();
  return (url: string) => {
    if (!url || url.startsWith("/assets/") || store.getState().saving || store.getState().publishing) return;
    if (JSON.stringify(store.getState().content).includes(JSON.stringify(url))) return;
    // Not worth interrupting anybody: a file that stays is listed as unused in Media.
    void call(dropUploadsAction([url])).then((res) => res.ok && patchMedia((list) => list.filter((a) => !res.data.includes(a.url))));
  };
}

/** Every file, for the Media screen. */
export function useMedia() {
  const state = useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    snap,
    snap,
  );
  useEffect(() => {
    // The last list shows at once and is brought up to date.
    if (!loading) void refreshMedia();
  }, []);
  const refresh = useCallback(() => refreshMedia(), []);
  return { ...state, refresh };
}

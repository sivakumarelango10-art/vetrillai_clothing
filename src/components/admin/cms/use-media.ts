"use client";

import { useCallback, useEffect, useSyncExternalStore } from "react";
import { listMediaAction } from "@/cms/actions";
import { call } from "@/lib/call";
import { errorInfo, type ApiErrorBody } from "@/lib/errors";
import type { MediaAsset, MediaCategory } from "@/cms/repository/types";

/* Small shared cache for the media library (used by the picker and the library page). */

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
  const res = await call(listMediaAction());
  loading = false;
  if (res.ok) {
    assets = res.data;
    error = null;
  } else error = res.error;
  update();
}

/** Update the cached list in place (after an upload, edit or delete). */
export function patchMedia(change: (current: MediaAsset[]) => MediaAsset[]) {
  assets = change(assets ?? []);
  update();
}

const TOO_LARGE = "These files are too large to upload here. Use images under 4 MB, and upload them one at a time.";

/** Upload files through the authenticated route handler. */
export async function uploadFiles(files: File[], category: MediaCategory, folder = ""): Promise<{ ok: true; assets: MediaAsset[] } | { ok: false; error: string }> {
  const form = new FormData();
  form.set("category", category);
  form.set("folder", folder);
  files.forEach((f) => form.append("files", f));
  let res: Response;
  try {
    res = await fetch("/api/cms/media", { method: "POST", body: form });
  } catch {
    return { ok: false, error: "The connection dropped during the upload. Please try again." };
  }
  // A host in front of the app can reject a large file with a page of its own instead of our answer.
  const body = (await res.json().catch(() => null)) as { assets?: MediaAsset[]; error?: ApiErrorBody["error"] } | null;
  if (!res.ok || !body?.assets) return { ok: false, error: body?.error?.message ?? (res.status === 413 ? TOO_LARGE : errorInfo(res.ok ? 500 : res.status).message) };
  const created = body.assets;
  patchMedia((current) => [...created, ...current]);
  return { ok: true, assets: created };
}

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
    if (!assets && !loading) void refreshMedia();
  }, []);
  const refresh = useCallback(() => refreshMedia(), []);
  return { ...state, refresh };
}

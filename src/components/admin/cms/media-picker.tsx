"use client";

import { Check, Loader2, Search, Upload, Video } from "lucide-react";
import Image from "next/image";
import { useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { Dialog, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { MEDIA_CATEGORIES, type MediaCategory } from "@/cms/repository/types";
import { cn } from "@/lib/utils";
import { AdminDialogContent } from "./ui";
import { uploadFiles, useMedia } from "./use-media";

export const CATEGORY_LABELS: Record<MediaCategory, string> = {
  logos: "Logos",
  homepage: "Homepage",
  products: "Products",
  collections: "Collections",
  campaigns: "Campaigns",
  banners: "Banners",
  editorial: "Editorial",
  other: "Other",
};

export function formatBytes(n: number) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

/** Upload one or more files into a category; returns created assets. */
export function UploadButton({ category, folder = "", onUploaded, label = "Upload", className, accept = "image/jpeg,image/png,image/webp,image/avif,image/gif,video/mp4,video/webm" }: { category: MediaCategory; folder?: string; onUploaded?: (urls: string[]) => void; label?: string; className?: string; accept?: string }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const upload = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy(true);
    const res = await uploadFiles(Array.from(files), category, folder);
    setBusy(false);
    if (input.current) input.current.value = "";
    if (!res.ok) {
      toast.error("Upload failed", { description: res.error });
      return;
    }
    toast.success(`${res.assets.length} file${res.assets.length === 1 ? "" : "s"} uploaded`);
    onUploaded?.(res.assets.map((a) => a.url));
  };
  return (
    <>
      <button type="button" onClick={() => input.current?.click()} disabled={busy} className={cn("inline-flex h-10 items-center gap-2 rounded-lg bg-[#111] px-4 text-sm font-medium text-white transition-colors hover:bg-black/85 disabled:opacity-60", className)}>
        {busy ? <Loader2 className="size-4 animate-spin" /> : <Upload className="size-4" />}
        {busy ? "Uploading…" : label}
      </button>
      <input ref={input} type="file" multiple accept={accept} className="sr-only" onChange={(e) => upload(e.target.files)} aria-label="Choose files to upload" />
    </>
  );
}

export function MediaPicker({ open, onOpenChange, onSelect, kind = "image", category = "homepage" }: { open: boolean; onOpenChange: (v: boolean) => void; onSelect: (url: string) => void; kind?: "image" | "video"; category?: MediaCategory }) {
  const { assets, loading, error } = useMedia();
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<MediaCategory | "all">("all");
  const [uploadCat, setUploadCat] = useState<MediaCategory>(category);
  const list = useMemo(
    () =>
      (assets ?? []).filter(
        (a) => (kind === "video" ? a.mime.startsWith("video/") : a.mime.startsWith("image/")) && (cat === "all" || a.category === cat) && `${a.name} ${a.folder} ${a.alt}`.toLowerCase().includes(q.toLowerCase()),
      ),
    [assets, kind, cat, q],
  );
  const pick = (url: string) => {
    onSelect(url);
    onOpenChange(false);
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <AdminDialogContent className="flex max-h-[90dvh] flex-col gap-0 overflow-hidden p-0 sm:max-w-4xl">
        <DialogHeader className="border-b border-[#EAEAEA] p-5">
          <DialogTitle className="text-lg font-semibold">Media library</DialogTitle>
          <DialogDescription>Choose {kind === "video" ? "a video" : "an image"} or upload a new one.</DialogDescription>
          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            <label className="relative flex-1">
              <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#999]" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name, folder or description" className="h-10 w-full rounded-lg border border-[#EAEAEA] pl-9 text-sm outline-none focus:border-[#111]" />
            </label>
            <select value={cat} onChange={(e) => setCat(e.target.value as MediaCategory | "all")} className="h-10 rounded-lg border border-[#EAEAEA] bg-white px-3 text-sm" aria-label="Filter by category">
              <option value="all">All categories</option>
              {MEDIA_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {CATEGORY_LABELS[c]}
                </option>
              ))}
            </select>
            <div className="flex gap-2">
              <select value={uploadCat} onChange={(e) => setUploadCat(e.target.value as MediaCategory)} className="h-10 rounded-lg border border-[#EAEAEA] bg-white px-2 text-sm" aria-label="Upload into category">
                {MEDIA_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {CATEGORY_LABELS[c]}
                  </option>
                ))}
              </select>
              <UploadButton category={uploadCat} accept={kind === "video" ? "video/mp4,video/webm" : undefined} onUploaded={(urls) => urls.length === 1 && pick(urls[0])} />
            </div>
          </div>
        </DialogHeader>
        <div className="min-h-[300px] flex-1 overflow-y-auto p-4">
          {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-[#B42318]">{error}</p>}
          {loading && !assets && (
            <div className="grid grid-cols-3 gap-3 sm:grid-cols-5">
              {Array.from({ length: 10 }).map((_, i) => (
                <div key={i} className="aspect-square animate-pulse rounded-lg bg-[#F2F2F2]" />
              ))}
            </div>
          )}
          {assets && list.length === 0 && <p className="py-16 text-center text-sm text-[#666]">No {kind === "video" ? "videos" : "images"} match. Upload one above.</p>}
          <ul className="grid grid-cols-3 gap-3 sm:grid-cols-5">
            {list.map((a) => (
              <li key={a.id}>
                <button type="button" onClick={() => pick(a.url)} className="group block w-full text-left">
                  <span className="relative block aspect-square overflow-hidden rounded-lg border border-[#EAEAEA] bg-[#F7F7F7] group-hover:border-[#111]">
                    {a.mime.startsWith("image/") ? (
                      <Image src={a.url} alt={a.alt || a.name} fill sizes="160px" className="object-cover" />
                    ) : (
                      <span className="flex h-full items-center justify-center text-[#666]">
                        <Video className="size-6" />
                      </span>
                    )}
                    <span className="absolute inset-0 hidden items-center justify-center bg-black/40 text-white group-hover:flex">
                      <Check className="size-6" />
                    </span>
                  </span>
                  <span className="mt-1 block truncate text-xs text-[#444]">{a.name}</span>
                  <span className="block text-[11px] text-[#666]">
                    {a.width ? `${a.width}×${a.height} · ` : ""}
                    {formatBytes(a.size)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      </AdminDialogContent>
    </Dialog>
  );
}

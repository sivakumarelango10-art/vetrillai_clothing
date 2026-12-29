"use client";

import { Copy, Pencil, RefreshCw, Trash2, Video } from "lucide-react";
import Image from "next/image";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { deleteMediaAction, dropUploadsAction, updateMediaAction } from "@/cms/actions";
import { call, showError } from "@/lib/call";
import { MEDIA_CATEGORIES, type MediaAsset, type MediaCategory } from "@/cms/repository/types";
import type { SiteContent } from "@/cms/schema";
import { cn } from "@/lib/utils";
import { Dialog, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AdminButton, AdminPageHeader, Panel } from "../admin-ui";
import { useEditor } from "../cms/editor-store";
import { ainput, alabel } from "../cms/fields";
import { CATEGORY_LABELS, formatBytes } from "../cms/upload-button";
import { AdminDialogContent, ConfirmDialog, EmptyState, FilterSelect, IconBtn, Notice, Pagination, Pill, SearchInput, formatDateTime, useTable } from "../cms/ui";
import { useTopics } from "../store/topics";
import { patchMedia, uploadFile, useMedia } from "../cms/use-media";

type Usage = "all" | "used" | "unused";

function Thumb({ asset, sizes }: { asset: MediaAsset; sizes: string }) {
  return asset.mime.startsWith("image/") ? (
    <Image src={asset.url} alt={asset.alt || asset.name} fill sizes={sizes} className={cn("object-contain", asset.name.includes("-light") && "bg-[#555]")} />
  ) : (
    <span className="flex h-full items-center justify-center text-[#666]">
      <Video className="size-7" />
    </span>
  );
}

function AssetDialog({ asset, used, onClose, onDelete }: { asset: MediaAsset; used: boolean; onClose: () => void; onDelete: () => void }) {
  const update = useEditor((s) => s.update);
  const [form, setForm] = useState({ name: asset.name, alt: asset.alt, category: asset.category, folder: asset.folder });
  const [busy, setBusy] = useState(false);
  const file = useRef<HTMLInputElement>(null);

  const save = async () => {
    setBusy(true);
    const res = await call(updateMediaAction(asset.id, form));
    setBusy(false);
    if (!res.ok) return showError(res);
    patchMedia((list) => list.map((a) => (a.id === asset.id ? res.data : a)));
    toast.success("Details saved");
    onClose();
  };

  /** Uploads the new file and points every use in the draft at it. The live store changes on publish. */
  const replace = async (next: File | undefined) => {
    if (!next) return;
    setBusy(true);
    const res = await uploadFile(next, asset.category, asset.folder);
    setBusy(false);
    if (!res.ok) return void toast.error("Upload failed", { description: res.error });
    const url = res.asset.url;
    if (used) update((c) => JSON.parse(JSON.stringify(c).replaceAll(JSON.stringify(asset.url), JSON.stringify(url))) as SiteContent);
    toast.success(used ? "Replaced everywhere in the draft" : "New file uploaded", { description: used ? "Publish to update the live store. The old file is deleted then." : undefined });
    onClose();
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <AdminDialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="pr-6 text-lg font-semibold">{asset.name}</DialogTitle>
          <DialogDescription className="text-sm text-[#666]">
            {asset.width ? `${asset.width} × ${asset.height} px · ` : ""}
            {formatBytes(asset.size)} · {asset.mime.split("/")[1].toUpperCase()}
            {!asset.builtIn && ` · added ${formatDateTime(asset.createdAt)}`}
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-5 sm:grid-cols-2">
          <div className="relative aspect-square overflow-hidden rounded-lg bg-[#F2F2F2]">
            {asset.mime.startsWith("video/") ? <video src={asset.url} controls muted className="h-full w-full object-contain" /> : <Thumb asset={asset} sizes="320px" />}
          </div>
          <div className="space-y-3">
            {asset.builtIn && <Notice>This file ships with the site. You can replace where it&apos;s used, but not rename or delete it.</Notice>}
            <fieldset disabled={asset.builtIn} className="space-y-3 disabled:opacity-60">
              <label className="block">
                <span className={alabel}>Name</span>
                <input value={form.name} maxLength={120} onChange={(e) => setForm({ ...form, name: e.target.value })} className={ainput} />
              </label>
              <label className="block">
                <span className={alabel}>Description (for accessibility)</span>
                <input value={form.alt} maxLength={200} onChange={(e) => setForm({ ...form, alt: e.target.value })} className={ainput} />
              </label>
              <label className="block">
                <span className={alabel}>Category</span>
                <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as MediaCategory })} className={ainput}>
                  {MEDIA_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {CATEGORY_LABELS[c]}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className={alabel}>Folder</span>
                <input value={form.folder} maxLength={60} placeholder="Diwali 2026" onChange={(e) => setForm({ ...form, folder: e.target.value })} className={ainput} />
              </label>
            </fieldset>
            <button
              type="button"
              className="inline-flex items-center gap-1.5 text-xs text-[#444] underline underline-offset-2"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(new URL(asset.url, window.location.origin).href);
                  toast.success("Link copied");
                } catch {
                  toast.error("The browser blocked copying");
                }
              }}
            >
              <Copy className="size-3.5" /> Copy file link
            </button>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 border-t border-[#EAEAEA] pt-4">
          <AdminButton variant="outline" disabled={busy} onClick={() => file.current?.click()}>
            <RefreshCw /> Replace file
          </AdminButton>
          <input ref={file} type="file" className="sr-only" aria-label="Choose the replacement file" accept={asset.mime.startsWith("video/") ? "video/mp4,video/webm" : "image/jpeg,image/png,image/webp,image/avif,image/gif"} onChange={(e) => void replace(e.target.files?.[0])} />
          {!asset.builtIn && (
            <AdminButton variant="ghost" className="text-[#B42318]" disabled={used || busy} aria-describedby={used ? "media-in-use" : undefined} onClick={onDelete}>
              <Trash2 /> Delete
            </AdminButton>
          )}
          {!asset.builtIn && (
            <AdminButton className="ml-auto" disabled={busy} onClick={save}>
              {busy ? "Working…" : "Save details"}
            </AdminButton>
          )}
        </div>
        {used && !asset.builtIn && (
          <p id="media-in-use" className="text-xs text-[#666]">
            This file is used in the draft. Replace it, or remove it from the page or product, before you delete it.
          </p>
        )}
      </AdminDialogContent>
    </Dialog>
  );
}

const SORTERS = { newest: (a: MediaAsset) => a.createdAt, name: (a: MediaAsset) => a.name.toLowerCase(), size: (a: MediaAsset) => a.size };

export function MediaLibrary() {
  const { assets, loading, error, refresh } = useMedia();
  useTopics(["media"], refresh);
  const content = useEditor((s) => s.content);
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<MediaCategory | "all">("all");
  const [usage, setUsage] = useState<Usage>("all");
  const [folder, setFolder] = useState("");
  const [open, setOpen] = useState<MediaAsset | null>(null);
  const [removing, setRemoving] = useState<MediaAsset | null>(null);
  const [tidying, setTidying] = useState(false);
  const [busy, setBusy] = useState(false);

  const haystack = JSON.stringify(content);
  const isUsed = (a: MediaAsset) => haystack.includes(JSON.stringify(a.url));
  const folders = [...new Set((assets ?? []).map((a) => a.folder).filter(Boolean))].sort();
  const list = (assets ?? []).filter(
    (a) => (cat === "all" || a.category === cat) && (!folder || a.folder === folder) && (usage === "all" || isUsed(a) === (usage === "used")) && `${a.name} ${a.alt} ${a.folder}`.toLowerCase().includes(q.trim().toLowerCase()),
  );
  const table = useTable(list, SORTERS, { key: "newest", desc: true }, 40);

  const unused = (assets ?? []).filter((a) => !a.builtIn && !isUsed(a));
  const tidy = async () => {
    setBusy(true);
    const res = await call(dropUploadsAction(unused.slice(0, 200).map((a) => a.url)));
    setBusy(false);
    setTidying(false);
    if (!res.ok) return showError(res, "Not deleted");
    patchMedia((l) => l.filter((a) => !res.data.includes(a.url)));
    const kept = unused.length - res.data.length;
    toast.success(`${res.data.length} ${res.data.length === 1 ? "file" : "files"} deleted`, { description: kept ? `${kept} kept: still used on the live site or in an order.` : undefined });
  };

  const remove = async () => {
    if (!removing) return;
    setBusy(true);
    const res = await call(deleteMediaAction(removing.id));
    setBusy(false);
    setRemoving(null);
    if (!res.ok) return showError(res, "Not deleted");
    patchMedia((l) => l.filter((a) => a.id !== removing.id));
    toast.success("File deleted");
  };

  return (
    <>
      <AdminPageHeader title="Media library" description="Every photo and video of the site. You add them where they are used, such as on the product. Files that are taken out are deleted when you publish."
        actions={
          unused.length > 0 && (
            <AdminButton variant="outline" onClick={() => setTidying(true)}>
              <Trash2 /> Delete {unused.length} unused
            </AdminButton>
          )
        }
      />
      <Panel>
        <div className="flex flex-wrap gap-2">
          <div className="min-w-56 flex-1">
            <SearchInput value={q} onChange={setQ} placeholder="Search by name, folder or description" />
          </div>
          <FilterSelect label="Category" value={cat} onChange={setCat} options={[{ value: "all", label: "All categories" }, ...MEDIA_CATEGORIES.map((c) => ({ value: c, label: CATEGORY_LABELS[c] }))]} />
          {folders.length > 0 && <FilterSelect label="Folder" value={folder} onChange={setFolder} options={[{ value: "", label: "All folders" }, ...folders.map((f) => ({ value: f, label: f }))]} />}
          <FilterSelect label="Usage" value={usage} onChange={setUsage} options={[{ value: "all", label: "Used and unused" }, { value: "used", label: "Used in the draft" }, { value: "unused", label: "Unused" }]} />
          <FilterSelect label="Sort by" value={table.sortKey} onChange={table.sortBy} options={[{ value: "newest", label: "Newest" }, { value: "name", label: "Name" }, { value: "size", label: "Size" }]} />
        </div>
        <div className="mt-5">
          {error && (
            <Notice tone="warning">
              {error}{" "}
              <button type="button" className="underline" onClick={refresh}>
                Try again
              </button>
            </Notice>
          )}
          {loading && !assets && (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 xl:grid-cols-6">
              {Array.from({ length: 12 }, (_, i) => (
                <div key={i} className="aspect-square animate-pulse rounded-lg bg-[#F2F2F2]" />
              ))}
            </div>
          )}
          {assets && list.length === 0 && <EmptyState title="No files match">Change the filters.</EmptyState>}
          <ul className="grid grid-cols-2 gap-4 sm:grid-cols-4 xl:grid-cols-6">
            {table.rows.map((a) => (
              <li key={a.id} className="min-w-0">
                <button type="button" onClick={() => setOpen(a)} className="group block w-full text-left" aria-label={`Open ${a.name}`}>
                  <span className="relative block aspect-square overflow-hidden rounded-lg border border-[#EAEAEA] bg-[#F2F2F2] group-hover:border-[#111]">
                    <Thumb asset={a} sizes="220px" />
                    {!isUsed(a) && (
                      <span className="absolute top-2 left-2">
                        <Pill tone="outline">Unused</Pill>
                      </span>
                    )}
                  </span>
                </button>
                <div className="mt-1.5 flex items-start gap-1">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-medium">{a.name}</p>
                    <p className="truncate text-[11px] text-[#666]">
                      {a.width ? `${a.width}×${a.height} · ` : ""}
                      {formatBytes(a.size)}
                    </p>
                  </div>
                  <IconBtn className="size-7" label={`Edit ${a.name}`} onClick={() => setOpen(a)}>
                    <Pencil />
                  </IconBtn>
                </div>
              </li>
            ))}
          </ul>
          <Pagination table={table} />
        </div>
      </Panel>
      {open && (
        <AssetDialog
          key={open.id}
          asset={open}
          used={isUsed(open)}
          onClose={() => setOpen(null)}
          onDelete={() => {
            setRemoving(open);
            setOpen(null);
          }}
        />
      )}
      <ConfirmDialog open={tidying} busy={busy} onClose={() => setTidying(false)} onConfirm={tidy} title={`Delete ${unused.length} unused ${unused.length === 1 ? "file" : "files"}?`} confirmLabel="Delete" danger>
        They are removed from storage and the database for good. Files that the live site or an order still uses are kept.
      </ConfirmDialog>
      <ConfirmDialog open={removing !== null} busy={busy} onClose={() => setRemoving(null)} onConfirm={remove} title={`Delete “${removing?.name}”?`} confirmLabel="Delete file" danger>
        The file is removed for good. If the live store or the saved draft still uses it, it won&apos;t be deleted.
      </ConfirmDialog>
    </>
  );
}

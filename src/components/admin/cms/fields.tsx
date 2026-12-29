"use client";

import { ChevronDown, Copy, ImagePlus, Link2, Loader2, Plus, Search, Trash2, Video, X } from "lucide-react";
import Image from "next/image";
import { useId, useMemo, useState } from "react";
import { Dialog, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { getPath, setPath, type Field } from "@/cms/fields";
import { newId } from "@/cms/schema/primitives";
import { fromStoreTime, storeTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useEditor } from "./editor-store";
import { PHOTO_TYPES, UploadButton, VIDEO_TYPES } from "./upload-button";
import { useDropUpload, useUploads } from "./use-media";
import { AdminDialogContent, SortableList } from "./ui";

/* ------------------------------------------------------------------ */
/* Shared styles (admin: white / black)                                */
/* ------------------------------------------------------------------ */

export const ainput = "h-10 w-full rounded-lg border border-[#EAEAEA] bg-white px-3 text-sm text-[#111] outline-none transition-colors placeholder:text-[#999] focus:border-[#111] focus:ring-2 focus:ring-black/5";
export const alabel = "mb-1.5 block text-[13px] font-medium text-[#111]";
export const ahelp = "mt-1 text-xs text-[#666]";

function Label({ htmlFor, children, help }: { htmlFor?: string; children: React.ReactNode; help?: string }) {
  return (
    <>
      <label htmlFor={htmlFor} className={alabel}>
        {children}
      </label>
      {help && <p className="-mt-1 mb-1.5 text-xs text-[#666]">{help}</p>}
    </>
  );
}

export function AdminSwitch({ checked, onChange, label, id }: { checked: boolean; onChange: (v: boolean) => void; label: string; id?: string }) {
  return (
    <button id={id} type="button" role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)} className="-m-2 inline-flex shrink-0 items-center p-2">
      <span className={cn("relative block h-[22px] w-10 rounded-full transition-colors", checked ? "bg-[#111]" : "bg-[#DADADA]")}>
        <span className={cn("absolute top-[3px] size-4 rounded-full bg-white shadow transition-all", checked ? "left-[21px]" : "left-[3px]")} />
      </span>
    </button>
  );
}

export function Segmented<T extends string | number>({ value, options, onChange, label }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-1 rounded-lg bg-[#F2F2F2] p-1">
      {options.map((o) => (
        <button
          type="button"
          key={String(o.value)}
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn("min-h-8 flex-1 rounded-md px-2.5 text-xs font-medium whitespace-nowrap transition-colors", value === o.value ? "bg-[#111] text-white shadow-sm" : "text-[#444] hover:bg-white")}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function ColorInput({ value, onChange, allowEmpty, id }: { value: string; onChange: (v: string) => void; allowEmpty?: boolean; id?: string }) {
  const [draft, setDraft] = useState(value);
  const [prev, setPrev] = useState(value);
  if (prev !== value) {
    setPrev(value);
    setDraft(value);
  }
  const valid = /^#[0-9a-fA-F]{6}$/.test(draft);
  return (
    <div className="flex items-center gap-2">
      <input type="color" aria-label="Pick colour" value={/^#[0-9a-fA-F]{6}$/.test(value) ? value : "#ffffff"} onChange={(e) => onChange(e.target.value)} className="h-10 w-11 shrink-0 cursor-pointer rounded-lg border border-[#EAEAEA] bg-white p-1" />
      <input
        id={id}
        value={draft}
        placeholder={allowEmpty ? "Theme default" : "#000000"}
        onChange={(e) => {
          const v = e.target.value.trim();
          setDraft(v);
          if (/^#[0-9a-fA-F]{6}$/.test(v) || (allowEmpty && v === "")) onChange(v);
        }}
        className={cn(ainput, "font-mono uppercase", draft && !valid && "border-red-400")}
        aria-invalid={!!draft && !valid}
      />
      {allowEmpty && value && (
        <button type="button" onClick={() => onChange("")} className="inline-flex size-10 shrink-0 items-center justify-center rounded-lg border border-[#EAEAEA] text-[#666] hover:text-[#111]" aria-label="Use theme default">
          <X className="size-4" />
        </button>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Media field                                                         */
/* ------------------------------------------------------------------ */

export function MediaField({ value, onChange, kind = "image", aspect = "4/3" }: { value: string; onChange: (v: string) => void; kind?: "image" | "video"; aspect?: string }) {
  const drop = useDropUpload();
  const set = (next: string) => {
    onChange(next);
    drop(value);
  };
  const { pending, upload } = useUploads("homepage", "", set);
  const busy = pending[0];
  return (
    <div className="flex items-start gap-3">
      <div className="relative w-28 shrink-0 overflow-hidden rounded-lg border border-dashed border-[#D6D6D6] bg-[#F7F7F7] text-[#666]" style={{ aspectRatio: aspect.replace("/", " / ") }} aria-busy={Boolean(busy)}>
        {kind === "video" ? (
          <span className="flex h-full items-center justify-center">{busy ? <Loader2 className="size-5 animate-spin" /> : <Video className={cn("size-6", !value && "opacity-40")} />}</span>
        ) : busy ? (
          <UploadingPhoto preview={busy.preview} />
        ) : value ? (
          <Image src={value} alt="" fill sizes="112px" className={cn(value.includes("/logo/") ? "object-contain p-1" : "object-cover", value.includes("-light") && "bg-[#555]")} />
        ) : (
          <span className="flex h-full items-center justify-center">
            <ImagePlus className="size-5 opacity-40" />
          </span>
        )}
      </div>
      <div className="min-w-0 flex-1 space-y-2 pt-0.5">
        <p className="truncate text-xs text-[#666]" role="status">
          {busy ? "Uploading…" : value ? (kind === "video" ? "Video chosen" : "Photo chosen") : kind === "video" ? "No video yet" : "No photo yet"}
        </p>
        <div className="flex flex-wrap gap-2">
          <UploadButton
            label={value ? "Replace" : kind === "video" ? "Upload video" : "Upload photo"}
            accept={kind === "video" ? VIDEO_TYPES : PHOTO_TYPES}
            disabled={Boolean(busy)}
            onFiles={(files) => void upload(files.slice(0, 1))}
            className="h-8 rounded-md border border-[#EAEAEA] bg-white px-3 text-xs text-[#111] hover:border-[#111] hover:bg-white"
          />
          {value && (
            <button type="button" disabled={Boolean(busy)} onClick={() => set("")} className="h-8 rounded-md px-2 text-xs text-[#B42318] hover:bg-red-50 disabled:opacity-50">
              Remove
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/** The photo from this device, dimmed while it uploads. */
export function UploadingPhoto({ preview }: { preview: string }) {
  return (
    <span className="relative block h-full w-full">
      {/* eslint-disable-next-line @next/next/no-img-element -- a local preview, not a file on the site */}
      <img src={preview} alt="" className="h-full w-full object-cover opacity-50" />
      <Loader2 className="absolute inset-0 m-auto size-4 animate-spin text-[#111]" />
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Catalogue pickers                                                   */
/* ------------------------------------------------------------------ */

export function ProductPicker({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const products = useEditor((s) => s.content.catalog.products);
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const byId = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);
  const filtered = products.filter((p) => `${p.name} ${p.sku}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <div>
      {value.length > 0 && (
        <SortableList items={value} getId={(id) => id} getLabel={(id) => byId.get(id)?.name ?? id} onChange={onChange} className="mb-2 space-y-1">
          {(id, handle) => {
            const p = byId.get(id);
            return (
              <div className="flex items-center gap-2 rounded-lg border border-[#EAEAEA] bg-white px-1 py-1">
                {handle}
                <div className="relative size-9 shrink-0 overflow-hidden rounded bg-[#F2F2F2]">{p?.images[0] && <Image src={p.images[0].src} alt="" fill sizes="36px" className="object-cover" />}</div>
                <span className="min-w-0 flex-1 truncate text-sm">{p?.name ?? <span className="text-[#B42318]">Missing product ({id})</span>}</span>
                <button type="button" onClick={() => onChange(value.filter((x) => x !== id))} className="inline-flex size-8 items-center justify-center rounded text-[#666] hover:bg-red-50 hover:text-[#B42318]" aria-label={`Remove ${p?.name ?? id}`}>
                  <X className="size-3.5" />
                </button>
              </div>
            );
          }}
        </SortableList>
      )}
      <button type="button" onClick={() => setOpen(true)} className="inline-flex h-9 items-center gap-1.5 rounded-md border border-[#EAEAEA] bg-white px-3 text-xs font-medium hover:border-[#111]">
        <Plus className="size-3.5" /> Choose products
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <AdminDialogContent className="max-h-[85dvh] gap-0 overflow-hidden p-0 sm:max-w-lg">
          <DialogHeader className="border-b border-[#EAEAEA] p-5">
            <DialogTitle className="text-lg font-semibold">Choose products</DialogTitle>
            <DialogDescription>{value.length} selected · order can be changed after closing.</DialogDescription>
            <label className="relative mt-2 block">
              <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#999]" />
              <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name or SKU" className={cn(ainput, "pl-9")} />
            </label>
          </DialogHeader>
          <ul className="max-h-[55dvh] overflow-y-auto p-2">
            {filtered.map((p) => {
              const on = value.includes(p.id);
              return (
                <li key={p.id}>
                  <label className="flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2 hover:bg-[#F7F7F7]">
                    <input type="checkbox" checked={on} onChange={() => onChange(on ? value.filter((x) => x !== p.id) : [...value, p.id])} className="size-4 accent-black" />
                    <div className="relative size-10 shrink-0 overflow-hidden rounded bg-[#F2F2F2]">{p.images[0] && <Image src={p.images[0].src} alt="" fill sizes="40px" className="object-cover" />}</div>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm">{p.name}</span>
                      <span className="block text-xs text-[#666]">{p.sku || p.id} · {p.status === "draft" ? "Unpublished" : "Published"}</span>
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
          <div className="flex justify-end border-t border-[#EAEAEA] p-4">
            <button type="button" onClick={() => setOpen(false)} className="h-10 rounded-lg bg-[#111] px-5 text-sm font-medium text-white">
              Done
            </button>
          </div>
        </AdminDialogContent>
      </Dialog>
    </div>
  );
}

function SlugChoice({ value, onChange, options, label }: { value: string | string[]; onChange: (v: string | string[]) => void; options: { slug: string; name: string }[]; label: string }) {
  if (Array.isArray(value)) {
    return (
      <div className="flex flex-wrap gap-1.5" role="group" aria-label={label}>
        {options.map((o) => {
          const on = value.includes(o.slug);
          return (
            <button
              type="button"
              key={o.slug}
              aria-pressed={on}
              onClick={() => onChange(on ? value.filter((v) => v !== o.slug) : [...value, o.slug])}
              className={cn("min-h-8 rounded-full border px-3 text-xs font-medium transition-colors", on ? "border-[#111] bg-[#111] text-white" : "border-[#EAEAEA] bg-white text-[#444] hover:border-[#111]")}
            >
              {o.name}
            </button>
          );
        })}
      </div>
    );
  }
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)} className={ainput} aria-label={label}>
      <option value="">— None —</option>
      {options.map((o) => (
        <option key={o.slug} value={o.slug}>
          {o.name}
        </option>
      ))}
    </select>
  );
}

/** Deep copy with fresh ids for nested list items, so a duplicate never shares ids with its source. */
export function withNewIds<T>(value: T): T {
  if (Array.isArray(value)) return value.map(withNewIds) as T;
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, k === "id" && typeof v === "string" ? newId(v.split("_")[0] || "item") : withNewIds(v)])) as T;
}

/* ------------------------------------------------------------------ */
/* Lists                                                               */
/* ------------------------------------------------------------------ */

function StringList({ value, onChange, itemLabel, max = 50 }: { value: string[]; onChange: (v: string[]) => void; itemLabel: string; max?: number }) {
  return (
    <div className="space-y-2">
      {value.map((v, i) => (
        <div key={i} className="flex gap-2">
          <input value={v} onChange={(e) => onChange(value.map((x, k) => (k === i ? e.target.value : x)))} className={ainput} aria-label={`${itemLabel} ${i + 1}`} />
          <button type="button" onClick={() => onChange(value.filter((_, k) => k !== i))} className="inline-flex size-10 shrink-0 items-center justify-center rounded-lg border border-[#EAEAEA] text-[#666] hover:text-[#B42318]" aria-label={`Remove ${itemLabel}`}>
            <X className="size-4" />
          </button>
        </div>
      ))}
      {value.length < max && (
        <button type="button" onClick={() => onChange([...value, ""])} className="inline-flex h-9 items-center gap-1.5 rounded-md border border-dashed border-[#D6D6D6] px-3 text-xs font-medium text-[#444] hover:border-[#111]">
          <Plus className="size-3.5" /> Add {itemLabel.toLowerCase()}
        </button>
      )}
    </div>
  );
}

function ObjectList({ field, value, onChange }: { field: Extract<Field, { kind: "list" }>; value: Record<string, unknown>[]; onChange: (v: Record<string, unknown>[]) => void }) {
  const [openId, setOpenId] = useState<string | null>(null);
  return (
    <div className="space-y-2">
      <SortableList items={value} getId={(item) => String(item.id)} getLabel={(item) => (field.titleKey && String(item[field.titleKey] ?? "")) || field.itemLabel} onChange={onChange}>
      {(item, handle, i) => {
        const key = String(item.id);
        const title = (field.titleKey && String(item[field.titleKey] ?? "")) || `${field.itemLabel} ${i + 1}`;
        const isOpen = openId === key;
        return (
          <div className="rounded-lg border border-[#EAEAEA] bg-white">
            <div className="flex items-center gap-1 px-1">
              {handle}
              <button type="button" onClick={() => setOpenId(isOpen ? null : key)} aria-expanded={isOpen} className="flex min-h-11 min-w-0 flex-1 items-center gap-2 px-1 text-left text-sm font-medium">
                <ChevronDown className={cn("size-4 shrink-0 text-[#999] transition-transform", isOpen && "rotate-180")} />
                <span className="line-clamp-2">{title}</span>
              </button>
              {(!field.max || value.length < field.max) && (
                <button
                  type="button"
                  onClick={() => {
                    const copy = { ...withNewIds(item), id: newId(String(field.itemLabel).toLowerCase().replace(/\W+/g, "") || "item") };
                    onChange([...value.slice(0, i + 1), copy, ...value.slice(i + 1)]);
                  }}
                  className="inline-flex size-8 items-center justify-center rounded text-[#666] hover:bg-[#F2F2F2]"
                  aria-label={`Duplicate ${title}`}
                >
                  <Copy className="size-3.5" />
                </button>
              )}
              <button type="button" onClick={() => onChange(value.filter((_, k) => k !== i))} className="inline-flex size-8 items-center justify-center rounded text-[#666] hover:bg-red-50 hover:text-[#B42318]" aria-label={`Delete ${title}`}>
                <Trash2 className="size-3.5" />
              </button>
            </div>
            {isOpen && (
              <div className="border-t border-[#EAEAEA] p-3">
                <FieldList fields={field.fields} value={item} onChange={(v) => onChange(value.map((x, k) => (k === i ? v : x)))} />
              </div>
            )}
          </div>
        );
      }}
      </SortableList>
      {(!field.max || value.length < field.max) && (
        <button
          type="button"
          onClick={() => {
            const created = field.create();
            onChange([...value, created]);
            setOpenId(String(created.id ?? value.length));
          }}
          className="inline-flex h-9 items-center gap-1.5 rounded-md border border-dashed border-[#D6D6D6] px-3 text-xs font-medium text-[#444] hover:border-[#111]"
        >
          <Plus className="size-3.5" /> Add {field.itemLabel.toLowerCase()}
        </button>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Single field                                                        */
/* ------------------------------------------------------------------ */

function FieldControl({ field, value, onChange }: { field: Exclude<Field, { kind: "group" }>; value: unknown; onChange: (v: unknown) => void }) {
  const id = useId();
  const categories = useEditor((s) => s.content.catalog.categories);
  const collections = useEditor((s) => s.content.catalog.collections);
  switch (field.kind) {
    case "text":
      return (
        <div>
          <Label htmlFor={id} help={field.help}>
            {field.label}
          </Label>
          <input id={id} value={String(value ?? "")} maxLength={field.max} placeholder={field.placeholder} onChange={(e) => onChange(e.target.value)} className={ainput} />
        </div>
      );
    case "textarea":
      return (
        <div>
          <Label htmlFor={id} help={field.help}>
            {field.label}
          </Label>
          <textarea id={id} value={String(value ?? "")} rows={field.rows ?? 3} maxLength={field.max} placeholder={field.placeholder} onChange={(e) => onChange(e.target.value)} className={cn(ainput, "h-auto py-2 leading-relaxed")} />
        </div>
      );
    case "url":
      return (
        <div>
          <Label htmlFor={id} help={field.help}>
            {field.label}
          </Label>
          <div className="relative">
            <Link2 className="absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-[#999]" />
            <input id={id} value={String(value ?? "")} placeholder={field.placeholder ?? "/shop or https://…"} onChange={(e) => onChange(e.target.value)} className={cn(ainput, "pl-8")} />
          </div>
        </div>
      );
    case "cta": {
      const v = (value ?? { label: "", href: "" }) as { label: string; href: string };
      return (
        <div>
          <Label help={field.help}>{field.label}</Label>
          <div className="grid gap-2 sm:grid-cols-2">
            <input value={v.label} placeholder="Button text" onChange={(e) => onChange({ ...v, label: e.target.value })} className={ainput} aria-label={`${field.label} text`} />
            <input value={v.href} placeholder="/shop" onChange={(e) => onChange({ ...v, href: e.target.value })} className={ainput} aria-label={`${field.label} link`} />
          </div>
        </div>
      );
    }
    case "image":
    case "video":
      return (
        <div>
          <Label help={field.help}>{field.label}</Label>
          <MediaField value={String(value ?? "")} onChange={onChange} kind={field.kind} aspect={field.kind === "image" ? field.aspect : "16/9"} />
        </div>
      );
    case "color":
      return (
        <div>
          <Label htmlFor={id} help={field.help}>
            {field.label}
          </Label>
          <ColorInput id={id} value={String(value ?? "")} onChange={onChange} allowEmpty={field.allowEmpty} />
        </div>
      );
    case "select":
      return (
        <div>
          <Label htmlFor={id} help={field.help}>
            {field.label}
          </Label>
          <select id={id} value={String(value ?? "")} onChange={(e) => onChange(typeof field.options[0]?.value === "number" ? Number(e.target.value) : e.target.value)} className={ainput}>
            {field.options.map((o) => (
              <option key={String(o.value)} value={String(o.value)}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
      );
    case "segmented":
      return (
        <div>
          <Label help={field.help}>{field.label}</Label>
          <Segmented label={field.label} value={value as string | number} options={field.options} onChange={onChange} />
        </div>
      );
    case "range":
      return (
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label htmlFor={id} className="text-[13px] font-medium text-[#111]">
              {field.label}
            </label>
            <span className="text-xs font-medium text-[#666] tabular-nums">
              {String(value)}
              {field.unit}
            </span>
          </div>
          <input id={id} type="range" min={field.min} max={field.max} step={field.step ?? 1} value={Number(value ?? field.min)} onChange={(e) => onChange(Number(e.target.value))} className="w-full accent-black" />
          {field.help && <p className={ahelp}>{field.help}</p>}
        </div>
      );
    case "number":
      return (
        <div>
          <Label htmlFor={id} help={field.help}>
            {field.label}
          </Label>
          <input id={id} type="number" min={field.min} max={field.max} step={field.step} value={Number.isFinite(Number(value)) ? Number(value) : 0} onChange={(e) => onChange(e.target.value === "" ? 0 : Number(e.target.value))} className={ainput} />
        </div>
      );
    case "toggle":
      return (
        <div className="flex items-center justify-between gap-4 py-1">
          <div>
            <label htmlFor={id} className="text-[13px] font-medium text-[#111]">
              {field.label}
            </label>
            {field.help && <p className={ahelp}>{field.help}</p>}
          </div>
          <AdminSwitch id={id} checked={Boolean(value)} onChange={onChange} label={field.label} />
        </div>
      );
    case "datetime": {
      return (
        <div>
          <Label htmlFor={id} help={field.help}>
            {field.label}
          </Label>
          <input id={id} type="datetime-local" value={storeTime(String(value ?? ""))} onChange={(e) => onChange(fromStoreTime(e.target.value))} className={ainput} />
        </div>
      );
    }
    case "products":
      return (
        <div>
          <Label help={field.help}>{field.label}</Label>
          <ProductPicker value={(value as string[]) ?? []} onChange={onChange} />
        </div>
      );
    case "collections":
      return (
        <div>
          <Label help={field.help}>{field.label}</Label>
          <SlugChoice label={field.label} value={(value as string | string[]) ?? ""} onChange={onChange} options={collections} />
        </div>
      );
    case "categories":
      return (
        <div>
          <Label help={field.help}>{field.label}</Label>
          <SlugChoice label={field.label} value={(value as string | string[]) ?? ""} onChange={onChange} options={categories} />
        </div>
      );
    case "stringList":
      return (
        <div>
          <Label help={field.help}>{field.label}</Label>
          <StringList value={(value as string[]) ?? []} onChange={onChange} itemLabel={field.itemLabel} max={field.max} />
        </div>
      );
    case "list":
      return (
        <div>
          <Label help={field.help}>{field.label}</Label>
          <ObjectList field={field} value={(value as Record<string, unknown>[]) ?? []} onChange={onChange} />
        </div>
      );
  }
}

function Group({ field, value, onChange }: { field: Extract<Field, { kind: "group" }>; value: Record<string, unknown>; onChange: (v: Record<string, unknown>) => void }) {
  const [open, setOpen] = useState(!field.collapsed);
  return (
    <fieldset className="rounded-xl border border-[#EAEAEA]">
      <legend className="sr-only">{field.label}</legend>
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="flex min-h-11 w-full items-center justify-between px-4 text-left text-sm font-semibold">
        {field.label}
        <ChevronDown className={cn("size-4 text-[#999] transition-transform", open && "rotate-180")} />
      </button>
      {open && (
        <div className="border-t border-[#EAEAEA] p-4">
          <FieldList fields={field.fields} value={value} onChange={onChange} />
        </div>
      )}
    </fieldset>
  );
}

/** Renders a list of field descriptors bound to an object. */
export function FieldList({ fields, value, onChange, className }: { fields: Field[]; value: Record<string, unknown>; onChange: (v: Record<string, unknown>) => void; className?: string }) {
  return (
    <div className={cn("space-y-4", className)}>
      {fields.filter((f) => f.kind === "group" || !f.when || f.when(value)).map((f, i) =>
        f.kind === "group" ? (
          <Group key={`g-${f.label}-${i}`} field={f} value={value} onChange={onChange} />
        ) : (
          <FieldControl key={f.key} field={f} value={getPath(value, f.key)} onChange={(v) => onChange(setPath(value, f.key, v))} />
        ),
      )}
    </div>
  );
}

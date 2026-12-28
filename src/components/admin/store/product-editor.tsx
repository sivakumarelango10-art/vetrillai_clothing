"use client";

import { ArrowLeft, Copy, ImagePlus, Plus, Star, Trash2, Wand2, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { deriveStock, discountPercent, effectivePrice, resolveBadges, withStock } from "@/cms/catalog";
import type { Field } from "@/cms/fields";
import { SIZES, newId, type CmsProduct } from "@/cms/schema";
import { formatPrice } from "@/lib/format";
import { cn } from "@/lib/utils";
import { AdminLink } from "../access";
import { AdminButton, Panel } from "../admin-ui";
import { useEditor } from "../cms/editor-store";
import { AdminSwitch, ColorInput, FieldList, ainput, alabel } from "../cms/fields";
import { MediaPicker, UploadButton } from "../cms/media-picker";
import { EmptyState, IconBtn, SortableList, slugify } from "../cms/ui";
import { useStock } from "./live";
import { StockInput } from "./stock-input";
import { DeleteProductDialog, PublishPill, StockPill, duplicateProduct } from "./products-table";

type Patch = (p: Partial<CmsProduct>) => void;

/** Number box that can be empty while typing. */
export function NumberInput({ value, onChange, min = 0, className, ...props }: { value: number | undefined; onChange: (v: number | undefined) => void; min?: number } & Omit<React.InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "min">) {
  const [draft, setDraft] = useState(value === undefined ? "" : String(value));
  const [prev, setPrev] = useState(value);
  if (prev !== value) {
    setPrev(value);
    if (Number(draft) !== value || draft === "") setDraft(value === undefined ? "" : String(value));
  }
  return (
    <input
      type="number"
      inputMode="decimal"
      min={min}
      value={draft}
      onChange={(e) => {
        setDraft(e.target.value);
        if (e.target.value === "") onChange(undefined);
        else if (Number.isFinite(Number(e.target.value)) && Number(e.target.value) >= min) onChange(Number(e.target.value));
      }}
      className={cn(ainput, className)}
      {...props}
    />
  );
}

function Images({ product, patch }: { product: CmsProduct; patch: Patch }) {
  const [open, setOpen] = useState(false);
  const add = (urls: string[]) => patch({ images: [...product.images, ...urls.filter((u) => !product.images.some((i) => i.src === u)).map((src) => ({ src, alt: product.name }))].slice(0, 20) });
  return (
    <Panel title="Photos" action={<span className="text-xs text-[#666]">{product.images.length} of 20</span>}>
      {product.images.length === 0 && <p className="mb-3 text-sm text-[#666]">Add at least one photo before publishing. The first one is the main photo.</p>}
      <SortableList items={product.images} getId={(i) => i.src} getLabel={(i) => i.alt || "photo"} onChange={(images) => patch({ images })}>
        {(img, handle, i) => (
          <div className="flex items-center gap-2 rounded-lg border border-[#EAEAEA] bg-white p-1.5">
            {handle}
            <span className="relative h-16 w-12 shrink-0 overflow-hidden rounded bg-[#F2F2F2]">
              <Image src={img.src} alt="" fill sizes="48px" className="object-cover" />
            </span>
            <input value={img.alt} maxLength={200} onChange={(e) => patch({ images: product.images.map((x, k) => (k === i ? { ...x, alt: e.target.value } : x)) })} className={ainput} aria-label={`Description of photo ${i + 1}`} placeholder="Describe the photo" />
            {i === 0 ? (
              <span className="px-2 text-xs font-medium whitespace-nowrap">Main</span>
            ) : (
              <IconBtn label="Make this the main photo" onClick={() => patch({ images: [img, ...product.images.filter((_, k) => k !== i)] })}>
                <Star />
              </IconBtn>
            )}
            <IconBtn danger label={`Remove photo ${i + 1}`} onClick={() => patch({ images: product.images.filter((_, k) => k !== i) })}>
              <X />
            </IconBtn>
          </div>
        )}
      </SortableList>
      <div className="mt-3 flex flex-wrap gap-2">
        <UploadButton category="products" folder={product.slug.slice(0, 60)} label="Upload photos" accept="image/jpeg,image/png,image/webp,image/avif" onUploaded={add} />
        <AdminButton variant="outline" onClick={() => setOpen(true)}>
          <ImagePlus /> From library
        </AdminButton>
      </div>
      <MediaPicker open={open} onOpenChange={setOpen} category="products" onSelect={(u) => add([u])} />
    </Panel>
  );
}

function Pricing({ product, patch }: { product: CmsProduct; patch: Patch }) {
  const off = discountPercent(product.price, product.salePrice);
  const badSale = product.salePrice !== undefined && product.salePrice >= product.price;
  return (
    <Panel title="Price">
      <div className="grid gap-4 sm:grid-cols-2">
        <label>
          <span className={alabel}>Price (₹)</span>
          <NumberInput value={product.price} min={0.01} step="any" onChange={(v) => v !== undefined && patch({ price: v })} />
        </label>
        <label>
          <span className={alabel}>Sale price (₹, optional)</span>
          <NumberInput value={product.salePrice} min={0.01} step="any" aria-invalid={badSale} onChange={(v) => patch({ salePrice: v })} />
        </label>
      </div>
      <p className={cn("mt-3 text-sm", badSale ? "text-[#B42318]" : "text-[#666]")}>
        {badSale ? "The sale price must be lower than the price." : off > 0 ? `Customers pay ${formatPrice(effectivePrice(product))}, ${off}% off.` : `Customers pay ${formatPrice(product.price)}.`}
      </p>
    </Panel>
  );
}

function Options({ product, patch }: { product: CmsProduct; patch: Patch }) {
  const { stock } = useStock();
  const { sizes, colors, variants } = product;
  const key = (size: string, color: string) => `${size}|${color}`;
  const wanted = sizes.flatMap((size) => (colors.length ? colors.map((c) => c.name) : [""]).map((color) => ({ size, color })));
  const have = new Set(variants.map((v) => key(v.size, v.color)));
  const missing = wanted.filter((w) => !have.has(key(w.size, w.color)));
  const stale = variants.filter((v) => !wanted.some((w) => key(w.size, w.color) === key(v.size, v.color)));
  const base = (product.sku || product.slug).toUpperCase().slice(0, 30);
  const sync = () =>
    patch({
      variants: wanted.map((w) => variants.find((v) => key(v.size, v.color) === key(w.size, w.color)) ?? { id: newId("var"), ...w, sku: [base, slugify(w.color).toUpperCase(), w.size].filter(Boolean).join("-").slice(0, 60), stock: 0 }).slice(0, 120),
    });
  // Renaming a colour keeps its variants (and their stock).
  const setColor = (i: number, next: { name: string; hex: string }) => patch({ colors: colors.map((c, k) => (k === i ? next : c)), variants: variants.map((v) => (v.color === colors[i].name ? { ...v, color: next.name } : v)) });
  return (
    <Panel title="Sizes, colours & stock">
      <p className={alabel}>Sizes</p>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Sizes">
        {SIZES.map((s) => {
          const on = sizes.includes(s);
          return (
            <button key={s} type="button" aria-pressed={on} onClick={() => patch({ sizes: SIZES.filter((x) => (x === s ? !on : sizes.includes(x))) })} className={cn("h-10 min-w-12 rounded-lg border px-3 text-sm font-medium", on ? "border-[#111] bg-[#111] text-white" : "border-[#EAEAEA] hover:border-[#111]")}>
              {s}
            </button>
          );
        })}
      </div>
      <p className={cn(alabel, "mt-5")}>Colours</p>
      <div className="space-y-2">
        {colors.map((c, i) => (
          <div key={i} className="grid grid-cols-[1fr_auto] gap-2 sm:grid-cols-[1fr_200px_auto]">
            <input value={c.name} maxLength={60} aria-label={`Colour ${i + 1} name`} onChange={(e) => setColor(i, { ...c, name: e.target.value })} className={ainput} />
            <div className="max-sm:order-last max-sm:col-span-2">
              <ColorInput value={c.hex} onChange={(hex) => setColor(i, { ...c, hex })} />
            </div>
            <IconBtn danger label={`Remove ${c.name || "colour"}`} onClick={() => patch({ colors: colors.filter((_, k) => k !== i) })}>
              <X />
            </IconBtn>
          </div>
        ))}
        {colors.length < 12 && (
          <AdminButton variant="outline" className="h-9 px-3" onClick={() => patch({ colors: [...colors, { name: `Colour ${colors.length + 1}`, hex: "#111111" }] })}>
            <Plus /> Add colour
          </AdminButton>
        )}
      </div>

      <div className="mt-6 border-t border-[#EAEAEA] pt-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-semibold">{variants.length ? "Stock by variant" : "Stock"}</p>
          {(missing.length > 0 || stale.length > 0) && wanted.length > 0 && (
            <AdminButton variant="outline" className="h-9 px-3" onClick={sync}>
              <Wand2 /> {variants.length ? "Match sizes and colours" : "Track stock by variant"}
            </AdminButton>
          )}
        </div>
        {variants.length > 0 && (missing.length > 0 || stale.length > 0) && (
          <p className="mt-2 text-xs text-[#B42318]">
            {missing.length > 0 && `${missing.length} combination${missing.length > 1 ? "s have" : " has"} no variant yet. `}
            {stale.length > 0 && `${stale.length} variant${stale.length > 1 ? "s use" : " uses"} a size or colour you removed.`}
          </p>
        )}
        {variants.length === 0 ? (
          <div className="mt-3">
            <span className={alabel}>Pieces in stock</span>
            {product.id in stock ? <StockInput id={product.id} label="Pieces in stock" /> : <NumberInput value={product.stock} step={1} aria-label="Pieces in stock" className="max-w-40" onChange={(v) => patch({ stock: Math.floor(v ?? 0) })} />}
          </div>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[460px] text-sm">
              <thead className="text-left text-xs text-[#666]">
                <tr>
                  <th className="pb-2 font-medium">Size</th>
                  <th className="pb-2 font-medium">Colour</th>
                  <th className="pb-2 font-medium">SKU</th>
                  <th className="w-24 pb-2 font-medium">Stock</th>
                </tr>
              </thead>
              <tbody>
                {variants.map((v) => {
                  const set = (n: Partial<typeof v>) => patch({ variants: variants.map((x) => (x.id === v.id ? { ...x, ...n } : x)) });
                  const name = `${v.size} ${v.color}`.trim();
                  return (
                    <tr key={v.id}>
                      <td className="py-1 pr-3 font-medium">{v.size}</td>
                      <td className="py-1 pr-3">{v.color || "—"}</td>
                      <td className="py-1 pr-3">
                        <input value={v.sku} maxLength={60} onChange={(e) => set({ sku: e.target.value })} className={cn(ainput, "h-9 font-mono text-xs")} aria-label={`SKU for ${name}`} />
                      </td>
                      <td className="py-1">
                        {`${product.id}:${v.id}` in stock ? <StockInput id={`${product.id}:${v.id}`} label={`Stock for ${name}`} /> : <NumberInput value={v.stock} step={1} className="h-9" aria-label={`Stock for ${name}`} onChange={(n) => set({ stock: Math.floor(n ?? 0) })} />}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <button type="button" className="mt-3 text-xs text-[#666] underline underline-offset-2" onClick={() => patch({ stock: deriveStock(withStock([product], stock)[0]).stock, variants: [] })}>
              Stop tracking by variant and keep one total
            </button>
          </div>
        )}
        <p className="mt-3 text-xs text-[#666]">After the product is published, stock is live: orders lower it, and a change here applies at once.</p>
      </div>
    </Panel>
  );
}

function Specs({ value, onChange }: { value: Record<string, string>; onChange: (v: Record<string, string>) => void }) {
  const [rows, setRows] = useState(() => Object.entries(value));
  const commit = (next: [string, string][]) => {
    setRows(next);
    onChange(Object.fromEntries(next.filter(([k]) => k.trim())));
  };
  return (
    <div>
      <p className={alabel}>Specifications</p>
      <div className="space-y-2">
        {rows.map(([k, v], i) => (
          <div key={i} className="flex gap-2">
            <input value={k} placeholder="Fit" maxLength={60} aria-label={`Specification ${i + 1} name`} onChange={(e) => commit(rows.map((r, n) => (n === i ? [e.target.value, r[1]] : r)))} className={cn(ainput, "w-2/5")} />
            <input value={v} placeholder="Relaxed" maxLength={200} aria-label={`Specification ${i + 1} value`} onChange={(e) => commit(rows.map((r, n) => (n === i ? [r[0], e.target.value] : r)))} className={ainput} />
            <IconBtn danger label="Remove specification" onClick={() => commit(rows.filter((_, n) => n !== i))}>
              <X />
            </IconBtn>
          </div>
        ))}
        <AdminButton variant="outline" className="h-9 px-3" onClick={() => commit([...rows, ["", ""]])}>
          <Plus /> Add specification
        </AdminButton>
      </div>
    </div>
  );
}

const BASIC: Field[] = [
  { kind: "text", key: "name", label: "Name", max: 120 },
  { kind: "text", key: "subtitle", label: "Short line under the name", max: 160 },
  { kind: "textarea", key: "description", label: "Description", rows: 6, max: 4000 },
  { kind: "text", key: "fabric", label: "Fabric", max: 80 },
];
const DETAILS: Field[] = [
  { kind: "stringList", key: "highlights", label: "Highlights", itemLabel: "Highlight", max: 12 },
  { kind: "stringList", key: "care", label: "Care instructions", itemLabel: "Instruction", max: 12 },
];
const SEO: Field[] = [
  { kind: "text", key: "slug", label: "Address", help: "vetrillai.in/product/… Changing it breaks links people already have.", max: 120 },
  { kind: "text", key: "seo.title", label: "Search title", max: 70 },
  { kind: "textarea", key: "seo.description", label: "Search description", max: 170 },
  { kind: "image", key: "seo.ogImage", label: "Social sharing image", help: "Empty uses the main photo.", aspect: "16/9" },
  { kind: "url", key: "seo.canonical", label: "Canonical address (advanced)", placeholder: "Leave empty in most cases" },
];
const ORGANISE: Field[] = [
  { kind: "categories", key: "category", label: "Category" },
  { kind: "text", key: "sku", label: "SKU", max: 60 },
  { kind: "stringList", key: "tags", label: "Tags", itemLabel: "Tag", max: 30 },
  { kind: "range", key: "popularity", label: "Popularity", min: 0, max: 100, help: "Higher products come first in the shop. From 85 they also appear in Trending." },
  { kind: "url", key: "instagramUrl", label: "Instagram post", placeholder: "https://www.instagram.com/p/…" },
];
const CUSTOM_BADGE: Field[] = [
  { kind: "text", key: "customBadge.text", label: "Own badge for this product", placeholder: "Pre-order", max: 30 },
  { kind: "color", key: "customBadge.bg", label: "Badge colour", when: (v) => Boolean((v.customBadge as { text: string }).text) },
  { kind: "color", key: "customBadge.fg", label: "Badge text colour", when: (v) => Boolean((v.customBadge as { text: string }).text) },
];

const LABELS = [
  ["trending", "Trending"],
  ["limited", "Limited edition"],
  ["exclusive", "Exclusive"],
] as const;

function Toggle({ label, help, checked, onChange }: { label: string; help?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-sm">
        {label}
        {help && <span className="block text-xs text-[#666]">{help}</span>}
      </span>
      <AdminSwitch checked={checked} label={label} onChange={onChange} />
    </div>
  );
}

export function ProductEditor({ productId }: { productId: string }) {
  const product = useEditor((s) => s.content.catalog.products.find((p) => p.id === productId));
  const all = useEditor((s) => s.content.catalog.products);
  const collections = useEditor((s) => s.content.catalog.collections);
  const badges = useEditor((s) => s.content.badges);
  const update = useEditor((s) => s.update);
  const router = useRouter();
  const { stock } = useStock();
  const [removing, setRemoving] = useState(false);
  const [now] = useState(() => Date.now());
  if (!product) return <EmptyState title="This product doesn't exist" action={<Link href="/admin/products" className="inline-flex items-center text-sm underline">Back to products</Link>} />;

  const patch: Patch = (p) => update((c) => ({ ...c, catalog: { ...c.catalog, products: c.catalog.products.map((x) => (x.id === productId ? { ...x, ...p } : x)) } }));
  const bound = (v: Record<string, unknown>) => patch({ ...v, instagramUrl: (v.instagramUrl as string) || undefined } as Partial<CmsProduct>);
  const value = product as unknown as Record<string, unknown>;
  const live = deriveStock(withStock([product], stock)[0], badges.lowStockThreshold);
  const preview = resolveBadges(live, badges, now);
  const toggleCollection = (slug: string, on: boolean) =>
    update((c) => ({ ...c, catalog: { ...c.catalog, collections: c.catalog.collections.map((k) => (k.slug === slug ? { ...k, productIds: on ? [...k.productIds, productId] : k.productIds.filter((x) => x !== productId) } : k)) } }));

  return (
    <>
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <Link href="/admin/products" aria-label="Back to products" className="inline-flex size-9 items-center justify-center rounded-md hover:bg-[#EAEAEA]">
          <ArrowLeft className="size-4" />
        </Link>
        <h1 className="min-w-0 flex-1 truncate text-2xl font-semibold tracking-[-0.02em]">{product.name || "Untitled product"}</h1>
        <PublishPill product={product} />
        <StockPill product={live} />
        <IconBtn
          label="Duplicate product"
          onClick={() => {
            const copy = duplicateProduct(product, all);
            update((c) => ({ ...c, catalog: { ...c.catalog, products: [copy, ...c.catalog.products] } }));
            router.push(`/admin/products/${copy.id}`);
          }}
        >
          <Copy />
        </IconBtn>
        <IconBtn danger label="Delete product" onClick={() => setRemoving(true)}>
          <Trash2 />
        </IconBtn>
      </div>
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-6">
          <Panel title="Details">
            <FieldList fields={BASIC} value={value} onChange={bound} />
          </Panel>
          <Images product={product} patch={patch} />
          <Pricing product={product} patch={patch} />
          <Options product={product} patch={patch} />
          <Panel title="More information">
            <FieldList fields={DETAILS} value={value} onChange={bound} />
            <div className="mt-5">
              <Specs value={product.specs} onChange={(specs) => patch({ specs })} />
            </div>
          </Panel>
          <Panel title="Search & address">
            <FieldList fields={SEO} value={value} onChange={bound} />
          </Panel>
        </div>
        <div className="space-y-6">
          <Panel title="Visibility">
            <div className="space-y-4">
              <Toggle label="Published" help="Goes live with your next publish." checked={product.status === "published"} onChange={(v) => patch({ status: v ? "published" : "draft" })} />
              {product.status === "published" && <FieldList fields={[{ kind: "datetime", key: "publishAt", label: "Show from (optional)", help: "Appears on the store within 5 minutes of this time." }]} value={value} onChange={bound} />}
            </div>
          </Panel>
          <Panel title="Organise">
            <FieldList fields={ORGANISE} value={value} onChange={bound} />
            <fieldset className="mt-4">
              <legend className={alabel}>Collections</legend>
              {collections.map((c) => (
                <label key={c.slug} className="flex min-h-9 items-center gap-2.5 text-sm touch:min-h-11">
                  <input type="checkbox" className="size-4 accent-black" checked={c.productIds.includes(productId)} onChange={(e) => toggleCollection(c.slug, e.target.checked)} /> {c.name}
                </label>
              ))}
            </fieldset>
          </Panel>
          <Panel title="Merchandising & badges">
            <div className="space-y-4">
              <Toggle label="New arrival" checked={product.isNewArrival} onChange={(v) => patch({ isNewArrival: v })} />
              <Toggle label="Bestseller" checked={product.isBestseller} onChange={(v) => patch({ isBestseller: v })} />
              <Toggle label="Featured" help="Used by Featured product sections." checked={product.isFeatured} onChange={(v) => patch({ isFeatured: v })} />
              {LABELS.map(([k, name]) => (
                <Toggle key={k} label={name} checked={product.labels.includes(k)} onChange={(v) => patch({ labels: v ? [...product.labels, k] : product.labels.filter((l) => l !== k) })} />
              ))}
              <FieldList fields={CUSTOM_BADGE} value={value} onChange={bound} />
              <div className="border-t border-[#EAEAEA] pt-4">
                <p className="mb-2 text-xs text-[#666]">Shown on the product card (sale and stock badges are automatic):</p>
                <div className="flex flex-wrap gap-1.5">
                  {preview.length === 0 && <span className="text-sm text-[#666]">None</span>}
                  {preview.map((b) => (
                    <span key={b.kind} className={cn("border border-black/10 px-2.5 py-1 text-[11px] font-medium", badges.shape === "pill" && "rounded-full")} style={{ background: b.bg, color: b.fg }}>
                      {b.label}
                    </span>
                  ))}
                </div>
                <AdminLink href="/admin/badges" className="mt-3 inline-flex items-center text-xs underline underline-offset-2">
                  Badge settings
                </AdminLink>
              </div>
            </div>
          </Panel>
        </div>
      </div>
      <DeleteProductDialog product={removing ? product : null} onClose={() => setRemoving(false)} onDeleted={() => router.push("/admin/products")} />
    </>
  );
}

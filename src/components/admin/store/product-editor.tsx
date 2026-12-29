"use client";

import { ArrowLeft, Copy, Plus, Star, Trash2, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { deriveStock, discountPercent, effectivePrice, resolveBadges, withStock } from "@/cms/catalog";
import type { Field } from "@/cms/fields";
import { categorySchema, collectionSchema, type CmsProduct } from "@/cms/schema";
import { MAX_VARIANTS } from "@/cms/sizes";
import { formatPrice } from "@/lib/format";
import { cn } from "@/lib/utils";
import { AdminLink } from "../access";
import { AdminButton, Panel } from "../admin-ui";
import { useEditor } from "../cms/editor-store";
import { AdminSwitch, ColorInput, FieldList, UploadingPhoto, ainput, alabel } from "../cms/fields";
import { PHOTO_TYPES, UploadButton } from "../cms/upload-button";
import { useDropUpload, useUploads } from "../cms/use-media";
import { EmptyState, IconBtn, Pill, SortableList } from "../cms/ui";
import { useStock } from "./live";
import { DeleteProductDialog, PublishPill, StockPill, duplicateProduct } from "./products-table";
import { AddSize, Availability, RemoveSize, SizeChip, StockLoading, StockStepper, pieces, sizeList, stockId, useSizes } from "./size-stock";
import { CreateDialog } from "./taxonomy";

/** A function gets the newest product, for changes that arrive later (uploads). */
type Patch = (p: Partial<CmsProduct> | ((current: CmsProduct) => Partial<CmsProduct>)) => void;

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

const MAX_PHOTOS = 20;

function Images({ product, patch }: { product: CmsProduct; patch: Patch }) {
  const drop = useDropUpload();
  const { pending, upload } = useUploads("products", product.slug.slice(0, 60), (src) => patch((p) => ({ images: [...p.images, { src, alt: p.name.slice(0, 200) }] })));
  const count = product.images.length + pending.length;
  const add = (files: File[]) => {
    const room = MAX_PHOTOS - count;
    if (files.length > room) toast.warning(`A product can have ${MAX_PHOTOS} photos`, { description: room ? `Only the first ${room} will be added.` : "Remove one first." });
    void upload(files.slice(0, room));
  };
  const remove = (src: string) => {
    patch((p) => ({ images: p.images.filter((x) => x.src !== src) }));
    drop(src);
  };
  return (
    <Panel
      title="Photos"
      action={
        <span className="text-xs text-[#666]" role="status">
          {pending.length ? `Uploading ${pending.length}…` : `${count} of ${MAX_PHOTOS}`}
        </span>
      }
    >
      {count === 0 && <p className="mb-3 text-sm text-[#666]">Add at least one photo before publishing. The first one is the main photo.</p>}
      <SortableList items={product.images} getId={(i) => i.src} getLabel={(i) => i.alt || "photo"} onChange={(images) => patch({ images })}>
        {(img, handle, i) => (
          <div className="flex items-center gap-2 rounded-lg border border-[#EAEAEA] bg-white p-1.5 max-sm:flex-wrap">
            {handle}
            <span className="relative h-16 w-12 shrink-0 max-sm:mr-auto max-sm:h-24 max-sm:w-18 overflow-hidden rounded bg-[#F2F2F2]">
              <Image src={img.src} alt="" fill sizes="72px" className="object-cover" />
            </span>
            <input value={img.alt} maxLength={200} onChange={(e) => patch({ images: product.images.map((x, k) => (k === i ? { ...x, alt: e.target.value } : x)) })} className={cn(ainput, "min-w-0 max-sm:order-last max-sm:basis-full")} aria-label={`Description of photo ${i + 1}`} placeholder="Describe the photo" />
            {i === 0 ? (
              <span className="px-2 text-xs font-medium whitespace-nowrap">Main</span>
            ) : (
              <IconBtn label="Make this the main photo" onClick={() => patch({ images: [img, ...product.images.filter((_, k) => k !== i)] })}>
                <Star />
              </IconBtn>
            )}
            <IconBtn danger label={`Remove photo ${i + 1}`} onClick={() => remove(img.src)}>
              <X />
            </IconBtn>
          </div>
        )}
      </SortableList>
      {pending.length > 0 && (
        <ul className="mt-2 flex flex-wrap gap-2" aria-label="Photos being uploaded">
          {pending.map((p) => (
            <li key={p.id} className="h-16 w-12 overflow-hidden rounded bg-[#F2F2F2]">
              <UploadingPhoto preview={p.preview} />
            </li>
          ))}
        </ul>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <UploadButton label="Upload photos" multiple accept={PHOTO_TYPES} disabled={count >= MAX_PHOTOS} onFiles={add} />
        {product.images.length > 0 && <p className="min-w-48 flex-1 text-xs text-[#666]">A photo you remove is deleted for good once the change is published.</p>}
      </div>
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

function Options({ product, patch, low }: { product: CmsProduct; patch: Patch; low: number }) {
  const { stock, at } = useStock();
  const { colors, variants } = product;
  const s = useSizes(product, patch);
  const [saved, setSaved] = useState(false);
  // Renaming a colour keeps its sizes and their stock.
  const setColor = (i: number, next: { name: string; hex: string }) => patch({ colors: colors.map((c, k) => (k === i ? next : c)), variants: variants.map((v) => (v.color === colors[i].name ? { ...v, color: next.name } : v)) });
  const several = colors.length > 1;
  const setSku = (id: string, sku: string) => patch({ variants: variants.map((v) => (v.id === id ? { ...v, sku } : v)) });
  if (at === 0)
    return (
      <Panel title="Sizes & stock">
        <StockLoading />
      </Panel>
    );
  return (
    <Panel title="Sizes & stock" action={<span className="rounded-full bg-[#111] px-3 py-1.5 text-xs font-medium text-white tabular-nums">Total: {s.total.toLocaleString("en-IN")}</span>}>
      <p className="mb-4 text-sm text-[#666]">Each size has its own number. The total is added up for you.</p>
      <AddSize onAdd={s.add} />
      {s.shared && product.sizes.length > 0 ? (
        <div className="mt-4 rounded-xl border border-[#EAEAEA] bg-[#FAFAFA] p-4">
          <p className="text-sm">
            <span className="font-medium">{sizeList(product)}</span> share one number.
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <StockStepper id={stockId(product)} label="Pieces in stock" value={product.stock} onDraft={(n) => patch({ stock: n })} onSaved={() => setSaved(true)} className="w-44" />
            <AdminButton variant="outline" onClick={s.split}>
              Set stock per size
            </AdminButton>
          </div>
        </div>
      ) : s.rows.length === 0 ? (
        <p className="mt-4 text-sm text-[#666]">No sizes yet. Add at least one before publishing.</p>
      ) : (
        <ul className="mt-4 space-y-2">
          {s.rows.map(({ variant: v, id, live, stock: n }) => {
            const name = several ? `${v.size} ${v.color}` : v.size;
            return (
              <li key={v.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-[#EAEAEA] bg-[#FAFAFA] px-3 py-2.5">
                <span className="flex w-28 items-center gap-1">
                  <SizeChip>{v.size}</SizeChip>
                  {s.canRemove && <RemoveSize size={v.size} onClick={() => s.askRemove(v.size)} />}
                </span>
                {several && <span className="w-28 truncate text-sm text-[#444]" title={v.color}>{v.color}</span>}
                <StockStepper id={id} label={`Stock for ${name}`} value={n} onDraft={(q) => s.setDraft(v.id, q)} onSaved={() => setSaved(true)} className="w-44" />
                <input value={v.sku} maxLength={60} placeholder="SKU (optional)" onChange={(e) => setSku(v.id, e.target.value)} className={cn(ainput, "h-10 min-w-32 flex-1 font-mono text-xs")} aria-label={`SKU for ${name}`} />
                <Availability n={n} low={low} live={live} className="ml-auto min-w-28" />
              </li>
            );
          })}
        </ul>
      )}
      <p role="status" className="mt-3 text-xs text-[#666]">
        {saved ? `Stock saved. Total: ${pieces(s.total)}.` : s.rows.some((r) => !r.live) || !(s.shared && stockId(product) in stock) ? "Numbers of new sizes start when you publish. After that a change applies at once, and orders lower it." : "A change applies at once, without publishing. Orders lower the number."}
      </p>

      <div className="mt-6 border-t border-[#EAEAEA] pt-5">
        <p className={alabel}>Colours</p>
        <div className="space-y-2">
          {colors.map((c, i) => (
            <div key={i} className="grid grid-cols-[1fr_auto] gap-2 sm:grid-cols-[1fr_200px_auto]">
              <input value={c.name} maxLength={60} aria-label={`Colour ${i + 1} name`} onChange={(e) => setColor(i, { ...c, name: e.target.value })} className={ainput} />
              <div className="max-sm:order-last max-sm:col-span-2">
                <ColorInput value={c.hex} onChange={(hex) => setColor(i, { ...c, hex })} />
              </div>
              <IconBtn danger label={`Remove ${c.name || "colour"}`} onClick={() => s.apply({ colors: colors.filter((_, k) => k !== i) })}>
                <X />
              </IconBtn>
            </div>
          ))}
          {colors.length < 12 && product.sizes.length * (colors.length + 1) <= MAX_VARIANTS && (
            <AdminButton variant="outline" className="h-9 px-3" onClick={() => s.apply({ colors: [...colors, { name: freeColour(colors), hex: "#111111" }] })}>
              <Plus /> Add colour
            </AdminButton>
          )}
        </div>
        {several && <p className="mt-3 text-xs text-[#666]">Every size has its own number in every colour.</p>}
      </div>
      {s.dialog}
    </Panel>
  );
}

/** "Colour 3": a name no other colour has, because stock belongs to the name. */
function freeColour(colors: { name: string }[]) {
  let n = colors.length + 1;
  while (colors.some((c) => c.name === `Colour ${n}`)) n++;
  return `Colour ${n}`;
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
const CATEGORY: Field[] = [{ kind: "categories", key: "category", label: "Category" }];
const ORGANISE: Field[] = [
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

/** Adds a category or collection without leaving the product, or opens the list of them. */
function Grouping({ kind, onAdd }: { kind: "category" | "collection"; onAdd: () => void }) {
  const link = "inline-flex min-h-9 items-center gap-1.5 text-xs font-medium underline underline-offset-2 touch:min-h-11";
  const many = kind === "category" ? "categories" : "collections";
  return (
    <div className="flex flex-wrap gap-x-4">
      <button type="button" onClick={onAdd} className={link}>
        <Plus className="size-3.5" /> Add a {kind}
      </button>
      <Link href={`/admin/products?view=${many}`} className={link}>
        Manage {many}
      </Link>
    </div>
  );
}

export function ProductEditor({ productId }: { productId: string }) {
  const product = useEditor((s) => s.content.catalog.products.find((p) => p.id === productId));
  const all = useEditor((s) => s.content.catalog.products);
  const { categories, collections } = useEditor((s) => s.content.catalog);
  const [adding, setAdding] = useState<"category" | "collection" | null>(null);
  const badges = useEditor((s) => s.content.badges);
  const update = useEditor((s) => s.update);
  const router = useRouter();
  const { stock, at } = useStock();
  const [removing, setRemoving] = useState(false);
  const [now] = useState(() => Date.now());
  if (!product) return <EmptyState title="This product doesn't exist" action={<Link href="/admin/products" className="inline-flex items-center text-sm underline">Back to products</Link>} />;

  const patch: Patch = (p) => update((c) => ({ ...c, catalog: { ...c.catalog, products: c.catalog.products.map((x) => (x.id === productId ? { ...x, ...(typeof p === "function" ? p(x) : p) } : x)) } }));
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
        <h1 className="min-w-0 flex-1 text-2xl leading-tight font-semibold tracking-[-0.02em] break-words max-sm:basis-[calc(100%-4rem)]">{product.name || "Untitled product"}</h1>
        <PublishPill product={product} />
        {at > 0 && <StockPill product={live} />}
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
          <Options product={product} patch={patch} low={badges.lowStockPerSize} />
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
            <FieldList fields={CATEGORY} value={value} onChange={bound} />
            <div className="mt-1 mb-4">
              <Grouping kind="category" onAdd={() => setAdding("category")} />
            </div>
            <FieldList fields={ORGANISE} value={value} onChange={bound} />
            <fieldset className="mt-4">
              <legend className={alabel}>Collections</legend>
              {collections.map((c) => (
                <label key={c.slug} className="flex min-h-9 items-center gap-2.5 text-sm touch:min-h-11">
                  <input type="checkbox" className="size-4 accent-black" checked={c.productIds.includes(productId)} onChange={(e) => toggleCollection(c.slug, e.target.checked)} /> {c.name} {!c.visible && <Pill>Hidden</Pill>}
                </label>
              ))}
            </fieldset>
            <Grouping kind="collection" onAdd={() => setAdding("collection")} />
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
      {adding && (
        <CreateDialog
          kind={adding}
          max={adding === "category" ? 60 : 80}
          taken={(adding === "category" ? categories : collections).map((c) => c.slug)}
          onClose={() => setAdding(null)}
          onCreate={(slug, name) => {
            // The product goes straight into it. A new collection stays hidden until it has its pictures.
            update((c) => ({
              ...c,
              catalog:
                adding === "category"
                  ? { ...c.catalog, categories: [...c.catalog.categories, categorySchema.parse({ slug, name })], products: c.catalog.products.map((p) => (p.id === productId ? { ...p, category: slug } : p)) }
                  : { ...c.catalog, collections: [...c.catalog.collections, collectionSchema.parse({ slug, name, visible: false, productIds: [productId] })] },
            }));
            setAdding(null);
          }}
        />
      )}
      <DeleteProductDialog product={removing ? product : null} onClose={() => setRemoving(false)} onDeleted={() => router.push("/admin/products")} />
    </>
  );
}

"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { AnimatePresence, motion } from "motion/react";
import { ArrowLeft, Copy, Edit3, ImagePlus, Plus, Search, Trash2, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { categories, collections } from "@/data/products";
import { formatPrice } from "@/lib/format";
import { cn } from "@/lib/utils";
import { getCategoryName } from "@/services/products";
import { useAdmin } from "@/stores/admin";
import type { CategorySlug, Product, Size } from "@/types";
import { AdminButton, AdminPageHeader, Panel, inputCls } from "./admin-ui";

/** Client-side id for products created in the demo admin (replaced by DB ids later). */
const newProductId = () => `vt-${Date.now().toString(36).slice(-6)}`;

const STOCK_TONE = { in_stock: "bg-olive/10 text-olive", low_stock: "bg-clay/15 text-clay", out_of_stock: "bg-destructive/10 text-destructive" };
const STOCK_LABEL = { in_stock: "In stock", low_stock: "Low stock", out_of_stock: "Sold out" };

export function ProductsTable() {
  const products = useAdmin((s) => s.products);
  const del = useAdmin((s) => s.deleteProduct);
  const upsert = useAdmin((s) => s.upsertProduct);
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<CategorySlug | "all">("all");
  const [confirm, setConfirm] = useState<Product | null>(null);

  const list = useMemo(() => products.filter((p) => (cat === "all" || p.category === cat) && p.name.toLowerCase().includes(q.toLowerCase())), [products, q, cat]);

  return (
    <div>
      <AdminPageHeader
        title="Products"
        description={`${products.length} products in your catalogue`}
        actions={
          <Link href="/admin/products/new" className="inline-flex h-10 items-center gap-2 rounded-md bg-ink px-4 text-sm font-medium text-ivory transition-colors hover:bg-olive">
            <Plus className="size-4" /> Add product
          </Link>
        }
      />
      <Panel>
        <div className="mb-5 flex flex-col gap-3 sm:flex-row">
          <label className="relative flex-1">
            <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-taupe" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search products" className={cn(inputCls, "pl-9")} aria-label="Search products" />
          </label>
          <select value={cat} onChange={(e) => setCat(e.target.value as CategorySlug | "all")} className={cn(inputCls, "sm:w-56")} aria-label="Filter by category">
            <option value="all">All categories</option>
            {categories.map((c) => (
              <option key={c.slug} value={c.slug}>{c.name}</option>
            ))}
          </select>
        </div>
        <div className="-mx-5 overflow-x-auto overscroll-x-contain sm:-mx-6">
          <table className="w-full min-w-[760px] text-sm">
            <thead>
              <tr className="border-b border-ink/8 text-left text-xs text-taupe">
                <th className="px-5 py-3 font-normal sm:px-6">Product</th>
                <th className="py-3 font-normal">Category</th>
                <th className="py-3 font-normal">Price</th>
                <th className="py-3 font-normal">Stock</th>
                <th className="py-3 font-normal">Status</th>
                <th className="px-5 py-3 text-right font-normal sm:px-6">Actions</th>
              </tr>
            </thead>
            <tbody>
              <AnimatePresence initial={false}>
                {list.map((p) => (
                  <motion.tr key={p.id} layout initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, x: -30 }} className="border-b border-ink/5 hover:bg-sand/40">
                    <td className="px-5 py-3 sm:px-6">
                      <div className="flex items-center gap-3">
                        <div className="relative h-14 w-11 shrink-0 overflow-hidden rounded bg-sand">
                          {p.images[0] && <Image src={p.images[0].src} alt="" fill sizes="44px" className="object-cover" />}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate font-medium">{p.name}</p>
                          <p className="text-xs text-taupe">{p.id}{p.isPlaceholder ? " · demo" : ""}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 text-taupe">{getCategoryName(p.category)}</td>
                    <td className="py-3 tabular-nums">
                      {formatPrice(p.salePrice ?? p.price)}
                      {p.salePrice && <span className="ml-1.5 text-xs text-taupe line-through">{formatPrice(p.price)}</span>}
                    </td>
                    <td className="py-3 tabular-nums">{p.stock}</td>
                    <td className="py-3">
                      <span className={cn("rounded-full px-2.5 py-1 text-[11px]", STOCK_TONE[p.stockStatus])}>{STOCK_LABEL[p.stockStatus]}</span>
                    </td>
                    <td className="px-5 py-3 sm:px-6">
                      <div className="flex justify-end gap-1">
                        <Link href={`/admin/products/${p.id}`} className="inline-flex size-10 items-center justify-center rounded-md hover:bg-ink/5" aria-label={`Edit ${p.name}`}>
                          <Edit3 className="size-4" />
                        </Link>
                        <button
                          className="inline-flex size-10 items-center justify-center rounded-md hover:bg-ink/5"
                          aria-label={`Duplicate ${p.name}`}
                          onClick={() => {
                            upsert({ ...p, id: newProductId(), slug: `${p.slug}-copy`, name: `${p.name} (copy)` });
                            toast.success("Product duplicated");
                          }}
                        >
                          <Copy className="size-4" />
                        </button>
                        <button className="inline-flex size-10 items-center justify-center rounded-md text-destructive hover:bg-destructive/10" aria-label={`Delete ${p.name}`} onClick={() => setConfirm(p)}>
                          <Trash2 className="size-4" />
                        </button>
                      </div>
                    </td>
                  </motion.tr>
                ))}
              </AnimatePresence>
            </tbody>
          </table>
          {!list.length && <p className="py-12 text-center text-sm text-taupe">No products match your search.</p>}
        </div>
      </Panel>

      <Dialog open={!!confirm} onOpenChange={(o) => !o && setConfirm(null)}>
        <DialogContent className="max-w-[calc(100%-2rem)] bg-ivory p-6 sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display text-2xl font-medium">Delete product?</DialogTitle>
            <DialogDescription>“{confirm?.name}” will be removed from the catalogue. This only affects the current demo session.</DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2">
            <AdminButton variant="outline" onClick={() => setConfirm(null)}>Cancel</AdminButton>
            <AdminButton
              variant="danger"
              onClick={() => {
                if (confirm) del(confirm.id);
                toast.success("Product deleted");
                setConfirm(null);
              }}
            >
              Delete
            </AdminButton>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/* ------------------------------------------------------------------ */
const SIZES: Size[] = ["XS", "S", "M", "L", "XL", "XXL"];
const schema = z
  .object({
    name: z.string().min(3, "Name is required"),
    slug: z.string().regex(/^[a-z0-9-]+$/, "Lowercase letters, numbers and dashes only"),
    subtitle: z.string().min(3, "Add a short subtitle"),
    description: z.string().min(20, "Description should be at least 20 characters"),
    category: z.enum(["three-piece-sets", "co-ord-sets", "maxi-dresses", "kurtis"]),
    collection: z.string().min(1),
    fabric: z.string().min(2, "Fabric is required"),
    price: z.coerce.number<number>().positive("Enter a price"),
    salePrice: z.coerce.number<number>().min(0).optional(),
    stock: z.coerce.number<number>().int().min(0),
    sizes: z.array(z.string()).min(1, "Pick at least one size"),
    colorName: z.string().min(2, "Colour name is required"),
    colorHex: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Hex like #3b4426"),
    isFeatured: z.boolean(),
    isNewArrival: z.boolean(),
    isBestseller: z.boolean(),
  })
  .refine((d) => !d.salePrice || d.salePrice < d.price, { path: ["salePrice"], message: "Sale price must be lower than price" });
type Values = z.infer<typeof schema>;

const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

export function ProductForm({ productId }: { productId?: string }) {
  const router = useRouter();
  const existing = useAdmin((s) => s.products.find((p) => p.id === productId));
  const upsert = useAdmin((s) => s.upsertProduct);
  const [images, setImages] = useState<{ src: string; alt: string }[]>(existing?.images ?? []);

  const { register, handleSubmit, formState, setValue, control } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: existing
      ? { ...existing, salePrice: existing.salePrice ?? 0, sizes: existing.sizes, colorName: existing.colors[0]?.name ?? "", colorHex: existing.colors[0]?.hex ?? "#3b4426" }
      : { category: "kurtis", collection: collections[0].slug, sizes: ["S", "M", "L"], colorHex: "#3b4426", isFeatured: false, isNewArrival: true, isBestseller: false, stock: 10, salePrice: 0 },
  });
  const sizes = useWatch({ control, name: "sizes" }) ?? [];
  const colorHex = useWatch({ control, name: "colorHex" });
  const e = formState.errors;

  if (productId && !existing) {
    return (
      <div className="py-20 text-center">
        <p className="font-display text-3xl">Product not found</p>
        <Link href="/admin/products" className="mt-4 inline-block text-sm text-olive underline">Back to products</Link>
      </div>
    );
  }

  const onFiles = (files: FileList | null) => {
    if (!files) return;
    const next = Array.from(files).slice(0, 8).map((f) => ({ src: URL.createObjectURL(f), alt: f.name }));
    setImages((imgs) => [...imgs, ...next]);
    toast("Preview added", { description: "Uploads go to Supabase Storage in the next phase." });
  };

  const onSubmit = async (v: Values) => {
    await new Promise((r) => setTimeout(r, 500));
    const base: Product = existing ?? {
      id: newProductId(),
      rating: 0,
      reviewCount: 0,
      popularity: 50,
      highlights: [],
      care: ["Gentle hand wash recommended", "Dry in shade"],
      specs: {},
      createdAt: "2026-12-15",
      stockStatus: "in_stock",
    } as unknown as Product;
    upsert({
      ...base,
      name: v.name,
      slug: v.slug,
      subtitle: v.subtitle,
      description: v.description,
      category: v.category,
      collection: v.collection,
      fabric: v.fabric,
      price: v.price,
      salePrice: v.salePrice ? v.salePrice : undefined,
      stock: v.stock,
      sizes: v.sizes as Size[],
      colors: [{ name: v.colorName, hex: v.colorHex }],
      isFeatured: v.isFeatured,
      isNewArrival: v.isNewArrival,
      isBestseller: v.isBestseller,
      images: images.length ? images : [{ src: "/assets/logo/vetrillai-logo-1200.webp", alt: v.name }],
      specs: { ...base.specs, Fabric: v.fabric },
    });
    toast.success(existing ? "Product updated" : "Product created");
    router.push("/admin/products");
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate>
      <Link href="/admin/products" className="mb-2 inline-flex min-h-11 items-center gap-2 text-sm text-taupe hover:text-ink">
        <ArrowLeft className="size-4" /> Products
      </Link>
      <AdminPageHeader
        title={existing ? "Edit product" : "Add product"}
        description={existing ? existing.name : "Create a new piece for the catalogue"}
        actions={
          <>
            <AdminButton type="button" variant="outline" onClick={() => router.push("/admin/products")}>Cancel</AdminButton>
            <AdminButton type="submit" disabled={formState.isSubmitting}>{formState.isSubmitting ? "Saving…" : "Save product"}</AdminButton>
          </>
        }
      />
      <div className="grid gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <Panel title="Details">
            <div className="grid gap-4 sm:grid-cols-2">
              <L label="Name" error={e.name?.message} className="sm:col-span-2">
                <input className={inputCls} {...register("name", { onChange: (ev) => !existing && setValue("slug", slugify(ev.target.value)) })} />
              </L>
              <L label="URL slug" error={e.slug?.message}>
                <input className={inputCls} {...register("slug")} />
              </L>
              <L label="Subtitle" error={e.subtitle?.message}>
                <input className={inputCls} {...register("subtitle")} />
              </L>
              <L label="Description" error={e.description?.message} className="sm:col-span-2">
                <textarea rows={5} className={cn(inputCls, "h-auto py-2")} {...register("description")} />
              </L>
            </div>
          </Panel>
          <Panel title="Media">
            <div className="grid grid-cols-3 gap-3 sm:grid-cols-5">
              <AnimatePresence>
                {images.map((img, i) => (
                  <motion.div key={img.src + i} layout initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.8 }} className="group relative aspect-[3/4] overflow-hidden rounded-md bg-sand">
                    <Image src={img.src} alt={img.alt} fill sizes="120px" className="object-cover" unoptimized={img.src.startsWith("blob:")} />
                    {i === 0 && <span className="absolute bottom-1 left-1 rounded bg-ink/80 px-1.5 text-[11px] text-ivory">Cover</span>}
                    <button type="button" onClick={() => setImages((x) => x.filter((_, k) => k !== i))} className="absolute top-1 right-1 inline-flex size-6 items-center justify-center rounded-full bg-ivory/90 opacity-0 transition-opacity group-hover:opacity-100" aria-label="Remove image">
                      <X className="size-3" />
                    </button>
                  </motion.div>
                ))}
              </AnimatePresence>
              <label className="flex aspect-[3/4] cursor-pointer flex-col items-center justify-center gap-2 rounded-md border border-dashed border-ink/25 text-xs text-taupe transition-colors hover:border-ink hover:text-ink">
                <ImagePlus className="size-5" /> Upload
                <input type="file" accept="image/*" multiple className="sr-only" onChange={(ev) => onFiles(ev.target.files)} />
              </label>
            </div>
            <p className="mt-3 text-xs text-taupe">Use 3:4 portrait images, at least 1200×1600px. Files stay in your browser until Supabase Storage is connected.</p>
          </Panel>
          <Panel title="Variants">
            <L label="Sizes" error={e.sizes?.message}>
              <div className="flex flex-wrap gap-2">
                {SIZES.map((s) => {
                  const on = sizes.includes(s);
                  return (
                    <button type="button" key={s} onClick={() => setValue("sizes", on ? sizes.filter((x) => x !== s) : [...sizes, s], { shouldValidate: true })} className={cn("h-10 min-w-12 rounded-md border px-3 text-sm transition-colors", on ? "border-ink bg-ink text-ivory" : "border-ink/15 hover:border-ink/40")}>
                      {s}
                    </button>
                  );
                })}
              </div>
            </L>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <L label="Colour name" error={e.colorName?.message}>
                <input className={inputCls} {...register("colorName")} />
              </L>
              <L label="Colour swatch" error={e.colorHex?.message}>
                <div className="flex gap-2">
                  <input type="color" className="h-10 w-12 shrink-0 cursor-pointer rounded-md border border-ink/15 bg-ivory" value={colorHex ?? "#3b4426"} onChange={(ev) => setValue("colorHex", ev.target.value)} aria-label="Pick colour" />
                  <input className={inputCls} {...register("colorHex")} />
                </div>
              </L>
            </div>
          </Panel>
        </div>
        <div className="space-y-6">
          <Panel title="Pricing & stock">
            <div className="grid gap-4">
              <L label="Price (₹)" error={e.price?.message}><input type="number" className={inputCls} {...register("price")} /></L>
              <L label="Sale price (₹, optional)" error={e.salePrice?.message}><input type="number" className={inputCls} {...register("salePrice")} /></L>
              <L label="Stock" error={e.stock?.message}><input type="number" className={inputCls} {...register("stock")} /></L>
            </div>
          </Panel>
          <Panel title="Organisation">
            <div className="grid gap-4">
              <L label="Category">
                <select className={inputCls} {...register("category")}>
                  {categories.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
                </select>
              </L>
              <L label="Collection">
                <select className={inputCls} {...register("collection")}>
                  {collections.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
                </select>
              </L>
              <L label="Fabric" error={e.fabric?.message}><input className={inputCls} {...register("fabric")} /></L>
            </div>
          </Panel>
          <Panel title="Merchandising">
            {(["isFeatured", "isNewArrival", "isBestseller"] as const).map((k) => (
              <label key={k} className="flex items-center justify-between border-b border-ink/5 py-3 text-sm last:border-0">
                {k === "isFeatured" ? "Featured on homepage" : k === "isNewArrival" ? "Mark as new arrival" : "Mark as bestseller"}
                <input type="checkbox" className="size-4 accent-[var(--color-olive)]" {...register(k)} />
              </label>
            ))}
          </Panel>
        </div>
      </div>
    </form>
  );
}

function L({ label, error, children, className }: { label: string; error?: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={className}>
      <p className="mb-1.5 text-xs font-medium text-ink/70">{label}</p>
      {children}
      {error && <p className="mt-1 text-xs text-destructive" role="alert">{error}</p>}
    </div>
  );
}

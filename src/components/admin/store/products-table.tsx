"use client";

import { Copy, Eye, EyeOff, Pencil, Plus, Trash2 } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { categoryName, deriveStock, discountPercent, effectivePrice, withStock } from "@/cms/catalog";
import { categorySchema, newId, productSchema, type CmsProduct } from "@/cms/schema";
import { formatPrice, storeDay } from "@/lib/format";
import { AdminButton, AdminPageHeader, Panel } from "../admin-ui";
import { useEditor } from "../cms/editor-store";
import { ainput, alabel } from "../cms/fields";
import { useStock } from "./live";
import { CreateDialog } from "./taxonomy";
import { ConfirmDialog, EmptyState, FilterSelect, IconBtn, Pagination, Pill, ROW_LINK, SearchInput, TableWrap, Th, uniqueSlug, useTable } from "../cms/ui";

const STOCK_LABEL = { in_stock: "In stock", low_stock: "Low stock", out_of_stock: "Out of stock" } as const;

export function PublishPill({ product }: { product: CmsProduct }) {
  const [now] = useState(() => Date.now());
  if (product.status === "draft") return <Pill>Unpublished</Pill>;
  if (product.publishAt && Date.parse(product.publishAt) > now) return <Pill tone="outline">Scheduled</Pill>;
  return <Pill tone="solid">Published</Pill>;
}

export function StockPill({ product }: { product: CmsProduct }) {
  return <Pill tone={product.stockStatus === "out_of_stock" ? "danger" : product.stockStatus === "low_stock" ? "outline" : "muted"}>{STOCK_LABEL[product.stockStatus]}</Pill>;
}

/** Copy with its own ids, address and SKUs; starts unpublished. */
export function duplicateProduct(p: CmsProduct, all: CmsProduct[]): CmsProduct {
  const name = `${p.name} copy`.slice(0, 120);
  return {
    ...structuredClone(p),
    id: newId("prd"),
    name,
    slug: uniqueSlug(name, all.map((x) => x.slug)),
    sku: "",
    status: "draft",
    publishAt: "",
    rating: 0,
    reviewCount: 0,
    createdAt: storeDay(),
    variants: p.variants.map((v) => ({ ...v, id: newId("var"), sku: "" })),
    seo: { ...p.seo, canonical: "" },
  };
}

export function ProductsTable() {
  const raw = useEditor((s) => s.content.catalog.products);
  const catalog = useEditor((s) => s.content.catalog);
  const threshold = useEditor((s) => s.content.badges.lowStockThreshold);
  const update = useEditor((s) => s.update);
  const router = useRouter();
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("all");
  const [status, setStatus] = useState<"all" | "published" | "draft" | "sale" | "low">("all");
  const [removing, setRemoving] = useState<CmsProduct | null>(null);
  const { stock, at, error } = useStock();
  const products = withStock(raw, stock).map((p) => deriveStock(p, threshold));
  const term = q.trim().toLowerCase();
  const list = products.filter(
    (p) =>
      (cat === "all" || p.category === cat) &&
      (status === "all" || (status === "sale" ? discountPercent(p.price, p.salePrice) > 0 : status === "low" ? p.stockStatus !== "in_stock" : p.status === status)) &&
      `${p.name} ${p.sku} ${p.tags.join(" ")}`.toLowerCase().includes(term),
  );
  const table = useTable(list, { name: (p) => p.name.toLowerCase(), price: effectivePrice, stock: (p) => p.stock, created: (p) => p.createdAt }, { key: "created", desc: true });
  const setProducts = (recipe: (l: CmsProduct[]) => CmsProduct[]) => update((c) => ({ ...c, catalog: { ...c.catalog, products: recipe(c.catalog.products) } }));

  return (
    <>
      <AdminPageHeader
        title="Products"
        description={`${raw.length} products. Changes stay in the draft until you publish.`}
        actions={
          <AdminButton onClick={() => router.push("/admin/products/new")}>
            <Plus /> Add product
          </AdminButton>
        }
      />
      <Panel>
        <div className="flex flex-wrap gap-2">
          <div className="min-w-56 flex-1">
            <SearchInput value={q} onChange={setQ} placeholder="Search by name, SKU or tag" />
          </div>
          <FilterSelect label="Category" value={cat} onChange={setCat} options={[{ value: "all", label: "All categories" }, ...catalog.categories.map((c) => ({ value: c.slug, label: c.name }))]} />
          <FilterSelect label="Status" value={status} onChange={setStatus} options={[{ value: "all", label: "Any status" }, { value: "published", label: "Published" }, { value: "draft", label: "Unpublished" }, { value: "sale", label: "On sale" }, { value: "low", label: "Low or out of stock" }]} />
        </div>
        <div className="mt-4">
          {list.length === 0 ? (
            <EmptyState title={raw.length ? "No products match" : "No products yet"}>{raw.length ? "Try another search or filter." : "Add your first product to start."}</EmptyState>
          ) : (
            <TableWrap minWidth={820}>
              <thead>
                <tr>
                  <Th table={table} sort="name">Product</Th>
                  <Th>Category</Th>
                  <Th table={table} sort="price">Price</Th>
                  <Th table={table} sort="stock">Stock</Th>
                  <Th>Status</Th>
                  <Th />
                </tr>
              </thead>
              <tbody>
                {table.rows.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <Link href={`/admin/products/${p.id}`} className={`flex items-center gap-3 font-medium hover:underline ${ROW_LINK}`}>
                        <span className="relative h-12 w-9 shrink-0 overflow-hidden rounded bg-[#F2F2F2]">{p.images[0] && <Image src={p.images[0].src} alt="" fill sizes="36px" className="object-cover" />}</span>
                        <span className="min-w-0">
                          <span className="line-clamp-2 sm:max-w-64">{p.name}</span>
                          <span className="block text-xs font-normal text-[#666]">{p.sku || "No SKU"}</span>
                        </span>
                      </Link>
                    </td>
                    <td>{categoryName(catalog, p.category)}</td>
                    <td className="tabular-nums">
                      {formatPrice(effectivePrice(p))}
                      {discountPercent(p.price, p.salePrice) > 0 && <s className="ml-1.5 text-xs text-[#666]">{formatPrice(p.price)}</s>}
                    </td>
                    <td data-label="Stock">
                      {/* Until the live numbers are here, the saved product may hold an older total. */}
                      {at === 0 ? (
                        <span className="text-[#666]">{error ? "Not available" : "Loading"}</span>
                      ) : (
                        <>
                          <span className="mr-2 tabular-nums">{p.stock}</span>
                          {p.stockStatus !== "in_stock" && <StockPill product={p} />}
                        </>
                      )}
                    </td>
                    <td>
                      <PublishPill product={p} />
                    </td>
                    <td>
                      <div className="flex justify-end">
                        <IconBtn label={`Edit ${p.name}`} onClick={() => router.push(`/admin/products/${p.id}`)}>
                          <Pencil />
                        </IconBtn>
                        <IconBtn label={p.status === "published" ? `Unpublish ${p.name}` : `Publish ${p.name}`} onClick={() => setProducts((l) => l.map((x) => (x.id === p.id ? { ...x, status: x.status === "published" ? "draft" : "published" } : x)))}>
                          {p.status === "published" ? <Eye /> : <EyeOff />}
                        </IconBtn>
                        <IconBtn
                          label={`Duplicate ${p.name}`}
                          onClick={() => {
                            const copy = duplicateProduct(p, raw);
                            setProducts((l) => [copy, ...l]);
                            toast.success("Product duplicated", { description: "The copy is unpublished." });
                            router.push(`/admin/products/${copy.id}`);
                          }}
                        >
                          <Copy />
                        </IconBtn>
                        <IconBtn danger label={`Delete ${p.name}`} onClick={() => setRemoving(p)}>
                          <Trash2 />
                        </IconBtn>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </TableWrap>
          )}
          <Pagination table={table} />
        </div>
      </Panel>
      <DeleteProductDialog product={removing} onClose={() => setRemoving(null)} />
    </>
  );
}

export function DeleteProductDialog({ product, onClose, onDeleted }: { product: CmsProduct | null; onClose: () => void; onDeleted?: () => void }) {
  const update = useEditor((s) => s.update);
  return (
    <ConfirmDialog
      open={product !== null}
      onClose={onClose}
      onConfirm={() => {
        const id = product?.id;
        // Remove it from collections and hand-picked sections too, so nothing points at a missing product.
        update((c) => ({
          ...c,
          catalog: { ...c.catalog, products: c.catalog.products.filter((p) => p.id !== id), collections: c.catalog.collections.map((k) => ({ ...k, productIds: k.productIds.filter((x) => x !== id) })) },
          pages: c.pages.map((p) => ({ ...p, sections: p.sections.map((s) => (s.type === "products" ? { ...s, settings: { ...s.settings, productIds: s.settings.productIds.filter((x) => x !== id) } } : s)) })),
        }));
        onClose();
        onDeleted?.();
      }}
      title={`Delete “${product?.name}”?`}
      confirmLabel="Delete product"
      danger
    >
      It leaves the store, its collections and hand-picked sections when you publish. To take it off sale for a while, unpublish it instead.
    </ConfirmDialog>
  );
}

export function NewProduct() {
  const catalog = useEditor((s) => s.content.catalog);
  const update = useEditor((s) => s.update);
  const router = useRouter();
  const [name, setName] = useState("");
  const [category, setCategory] = useState(catalog.categories[0]?.slug ?? "");
  const [price, setPrice] = useState("");
  const [adding, setAdding] = useState(false);
  const amount = Number(price);
  const valid = name.trim().length >= 2 && category !== "" && amount > 0;
  return (
    <div className="max-w-xl">
      <AdminPageHeader title="Add product" description="Start with the basics. Photos, sizes and stock come next, and it stays unpublished until you're ready." />
      <Panel>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!valid) return;
            const product = productSchema.parse({ id: newId("prd"), slug: uniqueSlug(name, catalog.products.map((p) => p.slug)), name: name.trim(), category, price: amount, status: "draft", isNewArrival: true, createdAt: storeDay() });
            update((c) => ({ ...c, catalog: { ...c.catalog, products: [product, ...c.catalog.products] } }));
            router.replace(`/admin/products/${product.id}`);
          }}
        >
          <label className="block">
            <span className={alabel}>Product name</span>
            <input autoFocus required minLength={2} maxLength={120} value={name} onChange={(e) => setName(e.target.value)} className={ainput} />
          </label>
          <label className="block">
            <span className={alabel}>Category</span>
            <select required value={category} onChange={(e) => setCategory(e.target.value)} className={ainput}>
              {catalog.categories.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <button type="button" onClick={() => setAdding(true)} className="-mt-2 inline-flex min-h-9 items-center gap-1.5 text-xs font-medium underline underline-offset-2 touch:min-h-11">
            <Plus className="size-3.5" /> Add a category
          </button>
          <label className="block">
            <span className={alabel}>Price (₹)</span>
            <input required type="number" min={1} step="any" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} className={ainput} />
          </label>
          <div className="flex justify-end gap-2">
            <AdminButton type="button" variant="outline" onClick={() => router.push("/admin/products")}>
              Cancel
            </AdminButton>
            <AdminButton type="submit" disabled={!valid}>
              Continue
            </AdminButton>
          </div>
        </form>
      </Panel>
      {adding && (
        <CreateDialog
          kind="category"
          max={60}
          taken={catalog.categories.map((c) => c.slug)}
          onClose={() => setAdding(false)}
          onCreate={(slug, label) => {
            update((c) => ({ ...c, catalog: { ...c.catalog, categories: [...c.catalog.categories, categorySchema.parse({ slug, name: label })] } }));
            setCategory(slug);
            setAdding(false);
          }}
        />
      )}
    </div>
  );
}

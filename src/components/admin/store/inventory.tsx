"use client";

import { CircleCheck, Download, History, Layers, Plus, RefreshCw } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useMemo, useState } from "react";
import { categoryName, deriveStock, withStock } from "@/cms/catalog";
import type { CmsProduct } from "@/cms/schema";
import { stockPerSize, toRestock } from "@/cms/sizes";
import { downloadCsv } from "@/lib/csv";
import { countOf, formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { AdminButton, AdminPageHeader } from "../admin-ui";
import { useEditor } from "../cms/editor-store";
import { EmptyState, FilterSelect, Notice, Pagination, Pill, SearchInput, useTable } from "../cms/ui";
import { useStock } from "./live";
import { useRead } from "./read";
import { StockPill } from "./products-table";
import { StockHistory } from "./stock-history";
import { AddSize, Availability, RemoveSize, SizeChip, StockLoading, StockStepper, pieces, sizeList, stockId, useSizes } from "./size-stock";

type Filter = "all" | "low" | "out" | "waiting";
type Sort = "name" | "stock";
/** Products on one page: all of them for now, without slowing the screen down once there are hundreds. */
const PAGE = 50;

function ProductStock({ product, category, low, lowSize, waitlist }: { product: CmsProduct; category: string; low: number; lowSize: number; waitlist: number }) {
  const update = useEditor((s) => s.update);
  const { stock } = useStock();
  const [adding, setAdding] = useState(false);
  const [history, setHistory] = useState(false);
  const [saved, setSaved] = useState(false);
  const patch = (p: Partial<CmsProduct>) => {
    setSaved(false);
    update((c) => ({ ...c, catalog: { ...c.catalog, products: c.catalog.products.map((x) => (x.id === product.id ? { ...x, ...p } : x)) } }));
  };
  const s = useSizes(product, patch);
  const status = deriveStock(withStock([product], stock)[0], low);
  const waiting = s.rows.some((r) => !r.live);
  const image = product.images[0];
  return (
    <section aria-label={product.name} className="rounded-xl border border-[#EAEAEA] bg-white p-4 sm:p-5">
      <div className="flex flex-wrap items-center gap-3 border-b border-[#EAEAEA] pb-4">
        <span className="relative size-11 shrink-0 overflow-hidden rounded-lg bg-[#F2F2F2]">{image && <Image src={image.src} alt="" fill sizes="44px" className="object-cover" />}</span>
        <div className="min-w-40 flex-1">
          <h2 className="font-semibold">
            <Link href={`/admin/products/${product.id}`} className="hover:underline touch:flex touch:min-h-11 touch:items-center">
              {product.name}
            </Link>
          </h2>
          <p className="text-xs text-[#666]">
            {category}
            {product.sku && <span className="font-mono"> · {product.sku}</span>}
          </p>
        </div>
        {waitlist > 0 && <Pill tone="outline">{countOf(waitlist, "customer")} waiting</Pill>}
        <StockPill product={status} />
        <span className="rounded-full bg-[#111] px-3 py-1.5 text-xs font-medium text-white tabular-nums">Total: {s.total.toLocaleString("en-IN")}</span>
      </div>

      <div className="mt-4 flex min-h-9 flex-wrap items-center justify-between gap-2">
        <h3 className="inline-flex items-center gap-2 text-sm font-medium text-[#444]">
          <Layers className="size-4" aria-hidden /> {s.shared ? "One number for all sizes" : "Stock per size"}
        </h3>
        <span className="flex flex-wrap gap-2">
          <AdminButton variant="outline" className="h-9 px-3" onClick={() => setHistory(true)}>
            <History /> History
          </AdminButton>
          {s.shared && product.sizes.length > 0 && (
            <AdminButton variant="outline" className="h-9 px-3" onClick={s.split}>
              Set stock per size
            </AdminButton>
          )}
          {!adding && (
            <AdminButton variant="outline" className="h-9 px-3" onClick={() => setAdding(true)}>
              <Plus /> Add size
            </AdminButton>
          )}
        </span>
      </div>
      {adding && (
        <div className="mt-3 max-w-lg">
          <AddSize autoFocus onAdd={s.add} onClose={() => setAdding(false)} />
        </div>
      )}

      <ul className="mt-3 grid grid-cols-[repeat(auto-fill,minmax(9.25rem,1fr))] gap-3">
        {s.shared ? (
          <li className="flex flex-col gap-2.5 rounded-xl border border-[#EAEAEA] bg-[#FAFAFA] p-3">
            <span className="flex min-h-7 items-center text-sm font-medium">{sizeList(product) || "No sizes yet"}</span>
            <StockStepper id={stockId(product)} label={`Stock for ${product.name}, all sizes`} value={product.stock} onDraft={(n) => patch({ stock: n })} onSaved={() => setSaved(true)} />
            <Availability n={s.total} low={low} live={stockId(product) in stock} />
          </li>
        ) : (
          s.rows.map(({ variant: v, id, live, stock: n }) => (
            <li key={v.id} className="flex flex-col gap-2.5 rounded-xl border border-[#EAEAEA] bg-[#FAFAFA] p-3">
              <span className="flex min-h-7 items-center gap-2">
                <SizeChip>{v.size}</SizeChip>
                {product.colors.length > 1 && <span className="min-w-0 truncate text-xs text-[#666]" title={v.color}>{v.color}</span>}
                {s.canRemove && (
                  <span className="-mr-1.5 ml-auto">
                    <RemoveSize size={v.size} onClick={() => s.askRemove(v.size)} />
                  </span>
                )}
              </span>
              <StockStepper id={id} label={`Stock for ${product.name}, ${v.size}${product.colors.length > 1 ? ` ${v.color}` : ""}`} value={n} onDraft={(q) => s.setDraft(v.id, q)} onSaved={() => setSaved(true)} />
              <Availability n={n} low={lowSize} live={live} />
            </li>
          ))
        )}
      </ul>
      <p role="status" className="text-sm">
        {saved ? (
          <span className="mt-4 inline-flex items-center gap-2 text-[#17633A]">
            <CircleCheck className="size-4" aria-hidden /> Stock saved. Total: {pieces(s.total)}.
          </span>
        ) : waiting ? (
          <span className="mt-4 block text-[#666]">New sizes and their numbers start in the store when you publish.</span>
        ) : null}
      </p>
      {s.dialog}
      {history && <StockHistory product={product} onClose={() => setHistory(false)} />}
    </section>
  );
}

export function InventoryScreen() {
  const catalog = useEditor((s) => s.content.catalog);
  const badges = useEditor((s) => s.content.badges);
  const threshold = badges.lowStockThreshold;
  const update = useEditor((s) => s.update);
  const { stock, error, at, refresh } = useStock();
  // Customers who asked to hear when a sold-out piece is back.
  const { data: waitlist } = useRead("waitlist", null);
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [sort, setSort] = useState<Sort>("name");
  const [busy, setBusy] = useState(false);

  const products = useMemo(() => withStock(catalog.products, stock).map((p) => deriveStock(p, threshold)), [catalog.products, stock, threshold]);
  const sizeOut = (p: CmsProduct) => p.stock <= 0 || p.variants.some((v) => v.stock <= 0);
  const low = new Set(toRestock(catalog.products, stock, badges).map((p) => p.id));
  const term = q.trim().toLowerCase();
  const list = products.filter(
    (p) =>
      (filter === "all" || (filter === "out" ? sizeOut(p) : filter === "waiting" ? Boolean(waitlist?.[p.id]) : low.has(p.id))) &&
      `${p.name} ${p.sku} ${categoryName(catalog, p.category)} ${p.variants.map((v) => v.sku).join(" ")}`.toLowerCase().includes(term),
  );
  const ordered = list.toSorted((a, b) => (sort === "stock" ? a.stock - b.stock : 0) || a.name.localeCompare(b.name));
  const table = useTable(ordered, {}, { key: "" }, PAGE);
  const raw = new Map(catalog.products.map((p) => [p.id, p]));
  const shared = products.filter((p) => !p.variants.length && p.sizes.length);

  const splitAll = () => {
    const totals = new Map(shared.map((p) => [p.id, p.stock]));
    update((c) => ({ ...c, catalog: { ...c.catalog, products: c.catalog.products.map((p) => (totals.has(p.id) ? { ...p, variants: stockPerSize(p, totals.get(p.id)!) } : p)) } }));
  };
  const csv = () =>
    downloadCsv("inventory.csv", [
      ["Product", "Size", "Colour", "SKU", "Category", "Stock"],
      ...ordered.flatMap((p) => {
        const c = categoryName(catalog, p.category);
        return p.variants.length ? p.variants.map((v) => [p.name, v.size, v.color, v.sku || p.sku, c, v.stock]) : [[p.name, "All sizes", "", p.sku, c, p.stock]];
      }),
    ]);

  return (
    <>
      <AdminPageHeader
        title="Inventory"
        description="Set the stock of each size. The total is added up for you, orders lower it, and changes here apply at once."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {at > 1 && <span className="mr-1 text-xs text-[#666] tabular-nums">Updated {formatDate(new Date(at).toISOString(), { hour: "numeric", minute: "2-digit", second: "2-digit" })}</span>}
            <AdminButton
              variant="outline"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                await refresh();
                setBusy(false);
              }}
            >
              <RefreshCw className={cn(busy && "motion-safe:animate-spin")} /> Refresh
            </AdminButton>
            <AdminButton variant="outline" disabled={!ordered.length || at === 0} onClick={csv}>
              <Download /> Export CSV
            </AdminButton>
          </div>
        }
      />
      <div className="space-y-4">
        {error && at > 0 && <Notice tone="warning">{error}</Notice>}
        {shared.length > 0 && at > 0 && (
          <Notice>
            <p>
              {shared.length === 1 ? "1 product still has" : `${shared.length} products still have`} one number for all sizes. Setting stock per size divides that number evenly as a start. Check the numbers, then publish.
            </p>
            <AdminButton variant="outline" className="mt-3 h-9 px-3" onClick={splitAll}>
              Set stock per size for {shared.length === 1 ? "it" : `all ${shared.length}`}
            </AdminButton>
          </Notice>
        )}
        <div className="flex flex-wrap gap-2">
          <div className="min-w-56 flex-1">
            <SearchInput value={q} onChange={(v) => (setQ(v), table.setPage(1))} placeholder="Search by product, category or SKU" />
          </div>
          <FilterSelect label="Stock level" value={filter} onChange={(v) => (setFilter(v), table.setPage(1))} options={[{ value: "all", label: "Any stock level" }, { value: "low", label: "Running low" }, { value: "out", label: "A size is out of stock" }, { value: "waiting", label: "Customers are waiting" }]} />
          <FilterSelect label="Sort by" value={sort} onChange={setSort} options={[{ value: "name", label: "Name" }, { value: "stock", label: "Lowest stock first" }]} />
        </div>
        {at === 0 ? <StockLoading /> : ordered.length === 0 ? <EmptyState title="Nothing matches" /> : table.rows.map((p) => <ProductStock key={p.id} product={raw.get(p.id)!} category={categoryName(catalog, p.category)} low={threshold} lowSize={badges.lowStockPerSize} waitlist={waitlist?.[p.id] ?? 0} />)}
        {at > 0 && <Pagination table={table} />}
      </div>
    </>
  );
}

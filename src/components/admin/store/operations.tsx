"use client";

import { ChartNoAxesColumn, Download, IndianRupee, ShoppingCart } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { categoryName, deriveStock, withStock } from "@/cms/catalog";
import { downloadCsv } from "@/lib/csv";
import { formatPrice } from "@/lib/format";
import { dashboardAction } from "@/server/actions/admin";
import { AdminButton, AdminPageHeader, BarList, Panel, RevenueChart, StatCard } from "../admin-ui";
import { useEditor } from "../cms/editor-store";
import { EmptyState, FilterSelect, Notice, Pagination, SearchInput, TableWrap, Th, useTable } from "../cms/ui";
import { useRemote, useStock } from "./live";
import { StockPill } from "./products-table";
import { StockInput } from "./stock-input";

/* ------------------------------ Inventory ------------------------------ */

export function InventoryScreen() {
  const catalog = useEditor((s) => s.content.catalog);
  const threshold = useEditor((s) => s.content.badges.lowStockThreshold);
  const { stock, error } = useStock();
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<"all" | "low" | "out">("all");
  const rows = withStock(catalog.products, stock).flatMap((raw) => {
    const product = deriveStock(raw, threshold);
    return raw.variants.length
      ? raw.variants.map((v) => ({ id: `${raw.id}:${v.id}`, product, option: `${v.size}${v.color ? ` / ${v.color}` : ""}`, sku: v.sku, stock: v.stock }))
      : [{ id: raw.id, product, option: "All sizes", sku: raw.sku, stock: raw.stock }];
  });
  const list = rows.filter((r) => (filter === "all" || (filter === "out" ? r.stock <= 0 : r.stock < threshold)) && `${r.product.name} ${r.sku} ${r.option}`.toLowerCase().includes(q.trim().toLowerCase()));
  const table = useTable(list, { name: (r) => r.product.name, stock: (r) => r.stock }, { key: "name" }, 30);
  return (
    <>
      <AdminPageHeader
        title="Inventory"
        description="Live stock. Orders lower it, and changes here apply at once without publishing."
        actions={
          <AdminButton variant="outline" disabled={!list.length} onClick={() => downloadCsv("inventory.csv", [["Product", "Option", "SKU", "Category", "Stock"], ...list.map((r) => [r.product.name, r.option, r.sku, categoryName(catalog, r.product.category), r.stock])])}>
            <Download /> Export CSV
          </AdminButton>
        }
      />
      <Panel>
        {error && <div className="mb-4"><Notice tone="warning">{error}</Notice></div>}
        <div className="flex flex-wrap gap-2">
          <div className="min-w-56 flex-1">
            <SearchInput value={q} onChange={setQ} placeholder="Search by product, SKU or size" />
          </div>
          <FilterSelect label="Stock level" value={filter} onChange={setFilter} options={[{ value: "all", label: "Any stock level" }, { value: "low", label: `Fewer than ${threshold}` }, { value: "out", label: "Out of stock" }]} />
        </div>
        <div className="mt-4">
          {list.length === 0 ? (
            <EmptyState title="Nothing matches" />
          ) : (
            <TableWrap minWidth={680}>
              <thead>
                <tr>
                  <Th table={table} sort="name">Product</Th>
                  <Th>Option</Th>
                  <Th>SKU</Th>
                  <Th table={table} sort="stock">Stock</Th>
                  <Th>Product status</Th>
                </tr>
              </thead>
              <tbody>
                {table.rows.map((r) => (
                  <tr key={r.id}>
                    <td><Link href={`/admin/products/${r.product.id}`} className="inline-flex items-center font-medium hover:underline">{r.product.name}</Link></td>
                    <td>{r.option}</td>
                    <td className="font-mono text-xs">{r.sku || "—"}</td>
                    <td>{r.id in stock ? <StockInput id={r.id} label={`Stock for ${r.product.name}, ${r.option}`} /> : <span className="text-[#666]">{r.stock} once published</span>}</td>
                    <td><StockPill product={r.product} /></td>
                  </tr>
                ))}
              </tbody>
            </TableWrap>
          )}
          <Pagination table={table} />
        </div>
      </Panel>
    </>
  );
}

/* ------------------------------ Analytics ------------------------------ */

export function AnalyticsScreen() {
  const threshold = useEditor((s) => s.content.badges.lowStockThreshold);
  const { data, error } = useRemote(`dashboard:${threshold}`, () => dashboardAction(threshold), ["order"]);
  return (
    <>
      <AdminPageHeader title="Analytics" description="Revenue counts paid orders. Refunded and cancelled orders are left out." />
      {error && <Notice tone="warning">{error}</Notice>}
      {!data && !error && <div className="h-64 animate-pulse rounded-xl bg-white" />}
      {data && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard label="Revenue" value={data.revenue} money hint="All time, paid orders" icon={IndianRupee} />
            <StatCard label="Paid orders" value={data.paidOrders} hint={`${data.orders.toLocaleString("en-IN")} placed in total`} icon={ShoppingCart} />
            <StatCard label="Average paid order" value={data.paidOrders ? Math.round(data.revenue / data.paidOrders) : 0} money hint="All time" icon={ChartNoAxesColumn} />
          </div>
          <div className="grid gap-6 xl:grid-cols-3">
            <Panel title="Last 6 months" className="xl:col-span-2">
              <RevenueChart data={data.months} />
            </Panel>
            <Panel title="Best sellers">{data.topProducts.length ? <BarList data={data.topProducts.map((p) => ({ label: p.name, value: p.revenue }))} format={formatPrice} /> : <p className="text-sm text-[#666]">Shows up after the first paid order.</p>}</Panel>
          </div>
        </div>
      )}
    </>
  );
}

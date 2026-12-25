"use client";

import { Download, Printer } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { categoryName, deriveStock } from "@/cms/catalog";
import { STATUS_LABEL } from "@/components/account/order-ui";
import { Dialog, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { downloadCsv } from "@/lib/csv";
import { formatDate, formatPrice } from "@/lib/format";
import type { Customer, Order, OrderStatus } from "@/types";
import { AdminButton, AdminPageHeader, BarList, Panel, RevenueChart, StatCard } from "../admin-ui";
import { useEditor } from "../cms/editor-store";
import { ainput } from "../cms/fields";
import { AdminDialogContent, EmptyState, FilterSelect, Notice, Pagination, Pill, SearchInput, TableWrap, Th, useTable } from "../cms/ui";
import { NumberInput } from "./product-editor";
import { StockPill } from "./products-table";
import { useOrders } from "./use-orders";
import { ChartNoAxesColumn, IndianRupee, ShoppingCart } from "lucide-react";

export const SampleNotice = ({ children }: { children: React.ReactNode }) => (
  <Notice tone="warning">
    <strong className="font-semibold">Sample data.</strong> {children}
  </Notice>
);

const STATUSES = Object.keys(STATUS_LABEL) as OrderStatus[];
const orderTone = (s: OrderStatus) => (s === "delivered" ? "solid" : s === "cancelled" ? "danger" : s === "pending" ? "outline" : "muted");
export const OrderPill = ({ status }: { status: OrderStatus }) => <Pill tone={orderTone(status)}>{STATUS_LABEL[status]}</Pill>;

/* ------------------------------ Orders ------------------------------ */

function OrderDialog({ order, busy, onClose, onStatus }: { order: Order; busy: boolean; onClose: () => void; onStatus: (s: OrderStatus) => void }) {
  const a = order.address;
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <AdminDialogContent className="print-slip max-h-[90dvh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="text-lg font-semibold">Order #{order.number}</DialogTitle>
          <DialogDescription className="text-sm text-[#666]">
            {formatDate(order.date)} · {order.paymentMethod} · payment {order.paymentStatus}
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 text-sm sm:grid-cols-2">
          <div>
            <p className="font-medium">{a.fullName}</p>
            <p className="text-[#666]">
              {a.line1}
              {a.line2 && `, ${a.line2}`}
              <br />
              {a.city}, {a.state} {a.pincode}
              <br />
              {a.phone}
            </p>
          </div>
          <label className="print:hidden">
            <span className="mb-1.5 block text-[13px] font-medium">Status</span>
            <select value={order.status} disabled={busy} onChange={(e) => onStatus(e.target.value as OrderStatus)} className={ainput}>
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {STATUS_LABEL[s]}
                </option>
              ))}
            </select>
          </label>
        </div>
        <ul className="divide-y divide-[#EAEAEA] border-y border-[#EAEAEA]">
          {order.items.map((it, i) => (
            <li key={i} className="flex items-center gap-3 py-3 text-sm">
              <span className="relative h-14 w-11 shrink-0 overflow-hidden rounded bg-[#F2F2F2]">
                <Image src={it.image} alt="" fill sizes="44px" className="object-cover" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{it.name}</span>
                <span className="text-xs text-[#666]">
                  {it.size} · {it.color} · Qty {it.quantity}
                </span>
              </span>
              <span className="tabular-nums">{formatPrice(it.price * it.quantity)}</span>
            </li>
          ))}
        </ul>
        <dl className="space-y-1 text-sm [&_div]:flex [&_div]:justify-between">
          <div><dt className="text-[#666]">Subtotal</dt><dd>{formatPrice(order.subtotal)}</dd></div>
          {order.discount > 0 && <div><dt className="text-[#666]">Discount</dt><dd>−{formatPrice(order.discount)}</dd></div>}
          <div><dt className="text-[#666]">Shipping</dt><dd>{order.shipping ? formatPrice(order.shipping) : "Free"}</dd></div>
          <div className="font-semibold"><dt>Total</dt><dd>{formatPrice(order.total)}</dd></div>
        </dl>
        <div className="flex justify-end print:hidden">
          <AdminButton variant="outline" onClick={() => window.print()}>
            <Printer /> Print packing slip
          </AdminButton>
        </div>
      </AdminDialogContent>
    </Dialog>
  );
}

export function OrdersScreen() {
  const { orders, error, busy, setStatus } = useOrders();
  const [q, setQ] = useState("");
  const [status, setFilter] = useState<OrderStatus | "all">("all");
  const [openId, setOpenId] = useState<string | null>(null);
  const list = (orders ?? []).filter((o) => (status === "all" || o.status === status) && `${o.number} ${o.customerName} ${o.customerEmail}`.toLowerCase().includes(q.trim().toLowerCase()));
  const table = useTable(list, { date: (o) => o.date, total: (o) => o.total, customer: (o) => o.customerName }, { key: "date", desc: true });
  const open = orders?.find((o) => o.id === openId);
  return (
    <>
      <AdminPageHeader
        title="Orders"
        actions={
          <AdminButton variant="outline" disabled={!list.length} onClick={() => downloadCsv("orders.csv", [["Order", "Date", "Customer", "Email", "Status", "Payment", "Total (INR)"], ...list.map((o) => [o.number, o.date.slice(0, 10), o.customerName, o.customerEmail, STATUS_LABEL[o.status], o.paymentStatus, o.total])])}>
            <Download /> Export CSV
          </AdminButton>
        }
      />
      <div className="space-y-4">
        <SampleNotice>Checkout doesn&apos;t save real orders yet, so these are examples. Status changes are saved.</SampleNotice>
        <Panel>
          <div className="flex flex-wrap gap-2">
            <div className="min-w-56 flex-1">
              <SearchInput value={q} onChange={setQ} placeholder="Search by order, name or email" />
            </div>
            <FilterSelect label="Status" value={status} onChange={setFilter} options={[{ value: "all", label: "Any status" }, ...STATUSES.map((s) => ({ value: s, label: STATUS_LABEL[s] }))]} />
          </div>
          <div className="mt-4">
            {error && <Notice tone="warning">{error}</Notice>}
            {!orders && !error && <div className="h-64 animate-pulse rounded-lg bg-[#F2F2F2]" />}
            {orders && list.length === 0 && <EmptyState title="No orders match" />}
            {list.length > 0 && (
              <TableWrap>
                <thead>
                  <tr>
                    <Th>Order</Th>
                    <Th table={table} sort="date">Date</Th>
                    <Th table={table} sort="customer">Customer</Th>
                    <Th>Status</Th>
                    <Th table={table} sort="total">Total</Th>
                  </tr>
                </thead>
                <tbody>
                  {table.rows.map((o) => (
                    <tr key={o.id}>
                      <td>
                        <button type="button" onClick={() => setOpenId(o.id)} className="min-h-9 font-medium underline-offset-2 hover:underline">
                          #{o.number}
                        </button>
                      </td>
                      <td>{formatDate(o.date)}</td>
                      <td>{o.customerName}</td>
                      <td><OrderPill status={o.status} /></td>
                      <td className="tabular-nums">{formatPrice(o.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </TableWrap>
            )}
            <Pagination table={table} />
          </div>
        </Panel>
      </div>
      {open && <OrderDialog order={open} busy={busy} onClose={() => setOpenId(null)} onStatus={(s) => void setStatus(open.id, s)} />}
    </>
  );
}

/* ------------------------------ Inventory ------------------------------ */

export function InventoryScreen() {
  const catalog = useEditor((s) => s.content.catalog);
  const threshold = useEditor((s) => s.content.badges.lowStockThreshold);
  const update = useEditor((s) => s.update);
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<"all" | "low" | "out">("all");
  const rows = catalog.products.flatMap((raw) => {
    const product = deriveStock(raw, threshold);
    return raw.variants.length
      ? raw.variants.map((v) => ({ key: `${raw.id}-${v.id}`, product, variantId: v.id as string | null, option: `${v.size}${v.color ? ` / ${v.color}` : ""}`, sku: v.sku, stock: v.stock }))
      : [{ key: raw.id, product, variantId: null, option: "All sizes", sku: raw.sku, stock: raw.stock }];
  });
  const list = rows.filter((r) => (filter === "all" || (filter === "out" ? r.stock <= 0 : r.stock < threshold)) && `${r.product.name} ${r.sku} ${r.option}`.toLowerCase().includes(q.trim().toLowerCase()));
  const table = useTable(list, { name: (r) => r.product.name, stock: (r) => r.stock }, { key: "name" }, 30);
  const setStock = (id: string, variantId: string | null, stock: number) =>
    update((c) => ({ ...c, catalog: { ...c.catalog, products: c.catalog.products.map((p) => (p.id !== id ? p : variantId ? { ...p, variants: p.variants.map((v) => (v.id === variantId ? { ...v, stock } : v)) } : { ...p, stock })) } }));
  return (
    <>
      <AdminPageHeader
        title="Inventory"
        description="Change the numbers here, then publish. Orders don't reduce stock automatically yet."
        actions={
          <AdminButton variant="outline" disabled={!list.length} onClick={() => downloadCsv("inventory.csv", [["Product", "Option", "SKU", "Category", "Stock"], ...list.map((r) => [r.product.name, r.option, r.sku, categoryName(catalog, r.product.category), r.stock])])}>
            <Download /> Export CSV
          </AdminButton>
        }
      />
      <Panel>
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
            <TableWrap minWidth={640}>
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
                  <tr key={r.key}>
                    <td><Link href={`/admin/products/${r.product.id}`} className="font-medium hover:underline">{r.product.name}</Link></td>
                    <td>{r.option}</td>
                    <td className="font-mono text-xs">{r.sku || "—"}</td>
                    <td><NumberInput value={r.stock} step={1} className="h-9 w-24" aria-label={`Stock for ${r.product.name}, ${r.option}`} onChange={(n) => setStock(r.product.id, r.variantId, Math.floor(n ?? 0))} /></td>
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

/* ------------------------------ Customers ------------------------------ */

export function CustomersScreen({ customers }: { customers: Customer[] }) {
  const [q, setQ] = useState("");
  const list = customers.filter((c) => `${c.name} ${c.email} ${c.city}`.toLowerCase().includes(q.trim().toLowerCase()));
  const table = useTable(list, { name: (c) => c.name, orders: (c) => c.orders, spent: (c) => c.totalSpent, joined: (c) => c.joinedAt }, { key: "spent", desc: true });
  return (
    <>
      <AdminPageHeader title="Customers" />
      <div className="space-y-4">
        <SampleNotice>Customer accounts aren&apos;t connected to a database yet, so these people are made up.</SampleNotice>
        <Panel>
          <SearchInput value={q} onChange={setQ} placeholder="Search by name, email or city" />
          <div className="mt-4">
            {list.length === 0 ? (
              <EmptyState title="No customers match" />
            ) : (
              <TableWrap>
                <thead>
                  <tr>
                    <Th table={table} sort="name">Customer</Th>
                    <Th>City</Th>
                    <Th table={table} sort="orders">Orders</Th>
                    <Th table={table} sort="spent">Spent</Th>
                    <Th table={table} sort="joined">Joined</Th>
                  </tr>
                </thead>
                <tbody>
                  {table.rows.map((c) => (
                    <tr key={c.id}>
                      <td>
                        <span className="block font-medium">{c.name}</span>
                        <span className="text-xs text-[#666]">{c.email}</span>
                      </td>
                      <td>{c.city}</td>
                      <td className="tabular-nums">{c.orders}</td>
                      <td className="tabular-nums">{formatPrice(c.totalSpent)}</td>
                      <td>{formatDate(c.joinedAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </TableWrap>
            )}
          </div>
        </Panel>
      </div>
    </>
  );
}

/* ------------------------------ Analytics ------------------------------ */

export function AnalyticsScreen({ months, sources }: { months: { month: string; revenue: number; orders: number }[]; sources: { source: string; share: number }[] }) {
  const revenue = months.reduce((n, m) => n + m.revenue, 0);
  const orders = months.reduce((n, m) => n + m.orders, 0);
  return (
    <>
      <AdminPageHeader title="Analytics" />
      <div className="space-y-6">
        <SampleNotice>These figures are examples. They become real once checkout saves orders and an analytics service is connected.</SampleNotice>
        <div className="grid gap-4 sm:grid-cols-3">
          <StatCard label="Revenue" value={revenue} money hint="Last 6 months, sample" icon={IndianRupee} />
          <StatCard label="Orders" value={orders} hint="Last 6 months, sample" icon={ShoppingCart} />
          <StatCard label="Average order" value={Math.round(revenue / orders)} money hint="Sample" icon={ChartNoAxesColumn} />
        </div>
        <div className="grid gap-6 xl:grid-cols-3">
          <Panel title="Revenue and orders" className="xl:col-span-2">
            <RevenueChart data={months} />
          </Panel>
          <Panel title="Where visitors come from">
            <BarList data={sources.map((s) => ({ label: s.source, value: s.share }))} />
          </Panel>
        </div>
      </div>
    </>
  );
}

"use client";

import { Download, RefreshCw } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { downloadCsv } from "@/lib/csv";
import { formatDate, formatPrice, storeDay } from "@/lib/format";
import { METHOD_LABEL, PAYMENT_LABEL, STATUS_LABEL, orderLabel } from "@/lib/order-status";
import { cn } from "@/lib/utils";
import { exportOrdersAction } from "@/server/actions/admin";
import type { OrderStats } from "@/server/admin-reads";
import type { OrderStatus, PaymentMethod, PaymentStatus } from "@/types";
import { AdminButton, AdminPageHeader, Panel } from "../admin-ui";
import { ainput } from "../cms/fields";
import { EmptyState, FilterSelect, Loading, Notice, Pagination, ROW_LINK, SearchInput, TableWrap, Th } from "../cms/ui";
import { attempt, useDebounced } from "./live";
import { OrderDialog, OrderPill, PaymentPill } from "./order-dialog";
import { useRead } from "./read";

const STATUSES = Object.keys(STATUS_LABEL) as OrderStatus[];
const PAYMENTS = Object.keys(PAYMENT_LABEL) as PaymentStatus[];
const METHODS = Object.keys(METHOD_LABEL) as PaymentMethod[];

interface Filter {
  status: OrderStatus | "all";
  /** "unpaid": waiting for the money, or the last try failed. */
  payment: PaymentStatus | "unpaid" | "all";
  method: PaymentMethod | "all";
  from: string;
  to: string;
}
const EVERYTHING: Filter = { status: "all", payment: "all", method: "all", from: "", to: "" };

const TILES: { key: keyof OrderStats; label: string; filter: Partial<Filter> }[] = [
  { key: "total", label: "Total orders", filter: {} },
  { key: "unpaid", label: "Pending payments", filter: { payment: "unpaid" } },
  { key: "paid", label: "Successful payments", filter: { payment: "paid" } },
  { key: "refundsDue", label: "Refunds pending", filter: { payment: "refund_due" } },
  { key: "cod", label: "COD orders", filter: { method: "cod" } },
  { key: "razorpay", label: "Razorpay orders", filter: { method: "razorpay" } },
];

export function OrdersScreen() {
  const router = useRouter();
  const pathname = usePathname();
  const openId = useSearchParams().get("open");
  const [q, setQ] = useState("");
  const [choice, setChoice] = useState<Filter>(EVERYTHING);
  const [page, setPage] = useState(1);
  const [exporting, setExporting] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const search = useDebounced(q.trim());
  const filter = { ...choice, search };
  const { data, error, loading, reload } = useRead("orders", { ...filter, page }, ["order"]);
  const { data: stats, reload: reloadStats } = useRead("orderStats", null, ["order"]);

  const pick = (f: Partial<Filter>) => {
    setChoice((now) => ({ ...now, ...f }));
    setPage(1);
  };
  const filtered = search !== "" || JSON.stringify(choice) !== JSON.stringify(EVERYTHING);
  const clear = () => {
    setQ("");
    pick(EVERYTHING);
  };
  const open = (id: string | null) => router.replace(id ? `${pathname}?open=${id}` : pathname, { scroll: false });
  const refresh = async () => {
    setRefreshing(true);
    await Promise.all([reload(), reloadStats()]);
    setRefreshing(false);
  };
  const exportCsv = async () => {
    setExporting(true);
    const res = await attempt(exportOrdersAction(filter));
    setExporting(false);
    if (res) downloadCsv("orders.csv", [["Order", "Date", "Customer", "Email", "Status", "Payment", "Method", "Total (INR)"], ...res.data.map((o) => [o.number, storeDay(o.date), o.customerName, o.customerEmail, orderLabel(o), PAYMENT_LABEL[o.paymentStatus], METHOD_LABEL[o.paymentMethod], o.total])]);
  };
  return (
    <>
      <AdminPageHeader
        title="Orders"
        description="New orders appear here by themselves."
        actions={
          <>
            <AdminButton variant="outline" disabled={refreshing} onClick={() => void refresh()}>
              <RefreshCw className={cn(refreshing && "motion-safe:animate-spin")} /> Refresh
            </AdminButton>
            <AdminButton variant="outline" disabled={!data?.total || exporting} onClick={() => void exportCsv()}>
              <Download /> {exporting ? "Exporting…" : "Export CSV"}
            </AdminButton>
          </>
        }
      />
      <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3 xl:grid-cols-6" role="group" aria-label="Order statistics">
        {TILES.map((t) => {
          const wanted = { ...EVERYTHING, ...t.filter };
          const on = !search && JSON.stringify(wanted) === JSON.stringify(choice);
          return (
            <button
              key={t.key}
              type="button"
              aria-pressed={on}
              onClick={() => {
                setQ("");
                pick(wanted);
              }}
              className={cn("min-w-0 rounded-xl border bg-white p-4 text-left transition-colors hover:border-[#999]", on ? "border-[#111]" : "border-[#EAEAEA]")}
            >
              <span className="block text-xs text-[#666] sm:text-sm">{t.label}</span>
              <span className="mt-2 block text-xl font-semibold tabular-nums">{stats ? stats[t.key].toLocaleString("en-IN") : "–"}</span>
            </button>
          );
        })}
      </div>
      <Panel>
        <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Order status">
          {(["all", ...STATUSES] as const).map((s) => (
            <button key={s} type="button" aria-pressed={choice.status === s} onClick={() => pick({ status: s })} className={cn("inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-sm transition-colors touch:h-11", choice.status === s ? "border-[#111] bg-[#111] text-white" : "border-[#EAEAEA] bg-white hover:border-[#999]")}>
              {s === "all" ? "All" : s === "pending" ? "New" : STATUS_LABEL[s]}
              {stats && <span className={cn("text-xs tabular-nums", choice.status === s ? "text-white/75" : "text-[#666]")}>{stats[s === "all" ? "total" : s].toLocaleString("en-IN")}</span>}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          <div className="min-w-56 flex-1">
            <SearchInput value={q} onChange={(v) => { setQ(v); setPage(1); }} placeholder="Search by order, name, email or phone" />
          </div>
          <FilterSelect label="Payment status" value={choice.payment} onChange={(payment) => pick({ payment })} options={[{ value: "all", label: "Any payment" }, { value: "unpaid", label: "Pending or failed" }, ...PAYMENTS.map((s) => ({ value: s, label: PAYMENT_LABEL[s] }))]} />
          <FilterSelect label="Payment method" value={choice.method} onChange={(method) => pick({ method })} options={[{ value: "all", label: "Any method" }, ...METHODS.map((m) => ({ value: m, label: METHOD_LABEL[m] }))]} />
          <span className="flex items-center gap-2 text-sm text-[#666] max-sm:w-full">
            <input type="date" aria-label="From date" value={choice.from} max={choice.to || undefined} onChange={(e) => pick({ from: e.target.value })} className={cn(ainput, "min-w-0 px-2 sm:w-36")} />
            to
            <input type="date" aria-label="To date" value={choice.to} min={choice.from || undefined} onChange={(e) => pick({ to: e.target.value })} className={cn(ainput, "min-w-0 px-2 sm:w-36")} />
          </span>
          {filtered && (
            <AdminButton variant="ghost" onClick={clear}>
              Clear filters
            </AdminButton>
          )}
        </div>
        <div className="mt-4" aria-busy={loading}>
          {error && <Notice tone="warning">{error}</Notice>}
          {!data && !error && <Loading className="h-64" />}
          {data && data.rows.length === 0 && <EmptyState title={filtered ? "No orders match" : "No orders yet"} />}
          {data && data.rows.length > 0 && (
            <TableWrap minWidth={940}>
              <thead>
                <tr>
                  <Th>Order</Th>
                  <Th>Date</Th>
                  <Th>Customer</Th>
                  <Th>Status</Th>
                  <Th>Payment</Th>
                  <Th>Method</Th>
                  <Th>Total</Th>
                </tr>
              </thead>
              <tbody>
                {data.rows.map((o) => (
                  <tr key={o.id}>
                    <td>
                      <button type="button" onClick={() => open(o.id)} className={`min-h-9 text-left font-medium underline-offset-2 hover:underline ${ROW_LINK}`}>
                        {o.number}
                      </button>
                    </td>
                    <td>{formatDate(o.date)}</td>
                    <td className="min-w-0 max-sm:basis-full">
                      <span className="block">{o.customerName}</span>
                      <span className="text-xs break-all text-[#666]">{o.customerEmail}</span>
                    </td>
                    <td><OrderPill order={o} /></td>
                    <td data-label="Payment"><PaymentPill status={o.paymentStatus} /></td>
                    <td className="text-[#666]">{METHOD_LABEL[o.paymentMethod]}</td>
                    <td className="font-medium tabular-nums max-sm:ml-auto">{formatPrice(o.total)}</td>
                  </tr>
                ))}
              </tbody>
            </TableWrap>
          )}
          {data && <Pagination table={{ total: data.total, page, pages: Math.ceil(data.total / data.pageSize), setPage }} />}
        </div>
      </Panel>
      {openId && <OrderDialog key={openId} id={openId} onClose={() => open(null)} />}
    </>
  );
}

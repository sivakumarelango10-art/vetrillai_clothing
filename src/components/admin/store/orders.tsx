"use client";

import { Download, Printer } from "lucide-react";
import Image from "next/image";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Dialog, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { downloadCsv } from "@/lib/csv";
import { formatDate, formatPrice, storeDay } from "@/lib/format";
import { METHOD_LABEL, NEXT_STATUS, PAYMENT_LABEL, STATUS_LABEL, orderLabel } from "@/lib/order-status";
import { exportOrdersAction, orderAction, ordersAction, refundOrderAction, setOrderStatusAction } from "@/server/actions/admin";
import type { Order, OrderStatus, OrderSummary, PaymentStatus } from "@/types";
import { AdminButton, AdminPageHeader, Panel } from "../admin-ui";
import { AdminSwitch, ainput, alabel } from "../cms/fields";
import { AdminDialogContent, EmptyState, FilterSelect, formatDateTime, Notice, Pagination, Pill, ROW_LINK, SearchInput, TableWrap, Th } from "../cms/ui";
import { attempt, useDebounced, useRemote } from "./live";

const STATUSES = Object.keys(STATUS_LABEL) as OrderStatus[];
const PAYMENTS = Object.keys(PAYMENT_LABEL) as PaymentStatus[];
const orderTone = (s: OrderStatus) => (s === "delivered" ? "solid" : s === "cancelled" || s === "returned" ? "danger" : s === "pending" ? "outline" : "muted");
export const OrderPill = ({ order }: { order: Pick<OrderSummary, "status" | "paymentMethod"> }) => <Pill tone={orderTone(order.status)}>{orderLabel(order)}</Pill>;
export const PaymentPill = ({ status }: { status: PaymentStatus }) => <Pill tone={status === "paid" ? "solid" : status === "failed" || status === "refund_due" ? "danger" : "muted"}>{PAYMENT_LABEL[status]}</Pill>;

const MOVE: Record<OrderStatus, string> = { pending: "", confirmed: "Confirm order", processing: "Start preparing", shipped: "Mark as shipped", delivered: "Mark as delivered", cancelled: "Cancel order", returned: "Mark as returned" };

function StatusForm({ order, onDone }: { order: Order; onDone: () => Promise<void> }) {
  const [to, setTo] = useState<OrderStatus | null>(null);
  const [note, setNote] = useState("");
  const [restock, setRestock] = useState(true);
  const [busy, setBusy] = useState(false);
  // An online order is confirmed by its payment, never by hand.
  const moves = NEXT_STATUS[order.status].filter((s) => !(order.status === "pending" && order.paymentMethod === "razorpay" && s === "confirmed"));
  if (!moves.length) return null;
  const back = to === "cancelled" || to === "returned";
  const save = async () => {
    if (!to) return;
    setBusy(true);
    const res = await attempt(setOrderStatusAction({ id: order.id, from: order.status, to, note, restock: back && restock }));
    if (res) {
      toast.success(`Order ${order.number}: ${STATUS_LABEL[to].toLowerCase()}`);
      setTo(null);
      setNote("");
    }
    await onDone();
    setBusy(false);
  };
  return (
    <div className="space-y-3 rounded-lg border border-[#EAEAEA] p-4 print:hidden">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Next step">
        {moves.map((s) => (
          <AdminButton key={s} type="button" variant="outline" aria-pressed={to === s} className={to === s ? "border-[#111] bg-[#F2F2F2]" : ""} onClick={() => setTo(to === s ? null : s)}>
            {MOVE[s]}
          </AdminButton>
        ))}
      </div>
      {to && (
        <>
          <label className="block">
            <span className={alabel}>{to === "shipped" ? "Courier and tracking number (the customer sees this)" : "Note for the customer (optional)"}</span>
            <input value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} className={ainput} />
          </label>
          {back && (
            <div className="flex items-center justify-between gap-3 text-sm">
              <span>{to === "cancelled" && order.status === "pending" ? "The pieces go back into stock" : "Put the pieces back into stock"}</span>
              {!(to === "cancelled" && order.status === "pending") && <AdminSwitch checked={restock} label="Put the pieces back into stock" onChange={setRestock} />}
            </div>
          )}
          {back && order.paymentStatus === "paid" && <p className="text-xs text-[#666]">The payment is then marked “Refund due”, and you can refund it here.</p>}
          <AdminButton type="button" variant={back ? "danger" : "primary"} disabled={busy} onClick={() => void save()}>
            {busy ? "Saving…" : MOVE[to]}
          </AdminButton>
        </>
      )}
    </div>
  );
}

function Refund({ order, onDone }: { order: Order; onDone: () => Promise<void> }) {
  const [sure, setSure] = useState(false);
  const [busy, setBusy] = useState(false);
  if (order.paymentStatus !== "refund_due") return null;
  const cash = order.paymentMethod === "cod";
  const run = async () => {
    setBusy(true);
    const res = await attempt(refundOrderAction(order.id));
    if (res) toast.success(res.data.pending ? "Refund started. The bank confirms it later." : cash ? "Cash refund recorded" : "Refund sent");
    await onDone();
    setBusy(false);
    setSure(false);
  };
  return (
    <div className="space-y-3 rounded-lg border border-[#F0D9A8] bg-[#FFFAEB] p-4 text-sm text-[#6B4A00] print:hidden">
      <p>
        <strong className="font-semibold">{formatPrice(order.total)} to refund.</strong> {cash ? "Return the money yourself, then record it here." : "Razorpay returns it to the way the customer paid. This can't be undone."}
      </p>
      <div className="flex gap-2">
        {sure && (
          <AdminButton type="button" variant="outline" disabled={busy} onClick={() => setSure(false)}>
            Cancel
          </AdminButton>
        )}
        <AdminButton type="button" disabled={busy} onClick={() => (sure ? void run() : setSure(true))}>
          {busy ? "Working…" : sure ? `Yes, ${cash ? "record" : "refund"} ${formatPrice(order.total)}` : cash ? "Record cash refund" : "Refund"}
        </AdminButton>
      </div>
    </div>
  );
}

function OrderBody({ order, reload }: { order: Order; reload: () => Promise<void> }) {
  const a = order.address;
  return (
    <>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <OrderPill order={order} /> <PaymentPill status={order.paymentStatus} />
        <span className="text-[#666]">{METHOD_LABEL[order.paymentMethod]}{order.payment.method && ` (${order.payment.method})`}</span>
      </div>
      {order.payment.failureReason && order.paymentStatus === "failed" && <p className="text-sm text-[#B42318]">{order.payment.failureReason}</p>}
      <StatusForm key={order.status} order={order} onDone={reload} />
      <Refund order={order} onDone={reload} />
      <div className="grid gap-4 text-sm sm:grid-cols-2">
        <div>
          <p className="text-xs text-[#666]">Customer</p>
          <p className="font-medium">{order.customerName}</p>
          <p className="break-words text-[#666]">
            {order.customerEmail}
            <br />
            {order.customerPhone}
          </p>
        </div>
        <div>
          <p className="text-xs text-[#666]">Deliver to ({order.delivery})</p>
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
      </div>
      <ul className="divide-y divide-[#EAEAEA] border-y border-[#EAEAEA]">
        {order.items.map((it, i) => (
          <li key={i} className="flex items-center gap-3 py-3 text-sm">
            <span className="relative h-14 w-11 shrink-0 overflow-hidden rounded bg-[#F2F2F2]">{it.image && <Image src={it.image} alt="" fill sizes="44px" className="object-cover" />}</span>
            <span className="min-w-0 flex-1">
              <span className="block font-medium">{it.name}</span>
              <span className="text-xs text-[#666]">
                {it.size}
                {it.color !== "Default" && ` · ${it.color}`} · Qty {it.quantity}
                {it.sku && ` · ${it.sku}`}
              </span>
            </span>
            <span className="tabular-nums">{formatPrice(it.price * it.quantity)}</span>
          </li>
        ))}
      </ul>
      <dl className="space-y-1 text-sm [&_div]:flex [&_div]:justify-between">
        <div><dt className="text-[#666]">Subtotal</dt><dd>{formatPrice(order.subtotal)}</dd></div>
        {order.discount > 0 && <div><dt className="text-[#666]">Discount{order.couponCode && ` (${order.couponCode})`}</dt><dd>−{formatPrice(order.discount)}</dd></div>}
        <div><dt className="text-[#666]">Shipping</dt><dd>{order.shipping ? formatPrice(order.shipping) : "Free"}</dd></div>
        {order.fees > 0 && <div><dt className="text-[#666]">Fees</dt><dd>{formatPrice(order.fees)}</dd></div>}
        <div className="font-semibold"><dt>Total</dt><dd>{formatPrice(order.total)}</dd></div>
      </dl>
      <div className="print:hidden">
        <p className="mb-2 text-sm font-semibold">History</p>
        <ol className="space-y-2 text-sm">
          {order.timeline.map((t, i) => (
            <li key={i} className="grid gap-x-3 sm:grid-cols-[170px_1fr]">
              <span className="text-[#666]">{formatDateTime(t.date)}</span>
              <span>
                {orderLabel({ status: t.status, paymentMethod: order.paymentMethod })}
                {t.note && <span className="block text-xs text-[#666]">{t.note}</span>}
              </span>
            </li>
          ))}
        </ol>
      </div>
      <div className="flex justify-end print:hidden">
        <AdminButton type="button" variant="outline" onClick={() => window.print()}>
          <Printer /> Print packing slip
        </AdminButton>
      </div>
    </>
  );
}

export function OrderDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { data: order, error, reload } = useRemote(id, () => orderAction(id), ["order"]);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <AdminDialogContent className="print-slip max-h-[90dvh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="text-lg font-semibold">{order ? `Order ${order.number}` : "Order"}</DialogTitle>
          <DialogDescription className="text-sm text-[#666]">{order ? `Placed ${formatDateTime(order.date)}` : "Loading…"}</DialogDescription>
        </DialogHeader>
        {error && <Notice tone="warning">{error}</Notice>}
        {!order && !error && <div className="h-64 animate-pulse rounded-lg bg-[#F2F2F2]" />}
        {order && <OrderBody order={order} reload={reload} />}
      </AdminDialogContent>
    </Dialog>
  );
}

export function OrdersScreen() {
  const router = useRouter();
  const pathname = usePathname();
  const openId = useSearchParams().get("open");
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<OrderStatus | "all">("all");
  const [payment, setPayment] = useState<PaymentStatus | "all">("all");
  const [page, setPage] = useState(1);
  const [exporting, setExporting] = useState(false);
  const search = useDebounced(q.trim());
  const filter = { search, status, payment };
  const { data, error, loading } = useRemote(JSON.stringify([filter, page]), () => ordersAction({ ...filter, page }), ["order"]);
  const open = (id: string | null) => router.replace(id ? `${pathname}?open=${id}` : pathname, { scroll: false });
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
          <AdminButton variant="outline" disabled={!data?.total || exporting} onClick={() => void exportCsv()}>
            <Download /> {exporting ? "Exporting…" : "Export CSV"}
          </AdminButton>
        }
      />
      <Panel>
        <div className="flex flex-wrap gap-2">
          <div className="min-w-56 flex-1">
            <SearchInput value={q} onChange={(v) => { setQ(v); setPage(1); }} placeholder="Search by order, name, email or phone" />
          </div>
          <FilterSelect label="Status" value={status} onChange={(v) => { setStatus(v); setPage(1); }} options={[{ value: "all", label: "Any status" }, ...STATUSES.map((s) => ({ value: s, label: s === "pending" ? "New or awaiting payment" : STATUS_LABEL[s] }))]} />
          <FilterSelect label="Payment" value={payment} onChange={(v) => { setPayment(v); setPage(1); }} options={[{ value: "all", label: "Any payment" }, ...PAYMENTS.map((s) => ({ value: s, label: PAYMENT_LABEL[s] }))]} />
        </div>
        <div className="mt-4" aria-busy={loading}>
          {error && <Notice tone="warning">{error}</Notice>}
          {!data && !error && <div className="h-64 animate-pulse rounded-lg bg-[#F2F2F2]" />}
          {data && data.rows.length === 0 && <EmptyState title={search || status !== "all" || payment !== "all" ? "No orders match" : "No orders yet"} />}
          {data && data.rows.length > 0 && (
            <TableWrap minWidth={820}>
              <thead>
                <tr>
                  <Th>Order</Th>
                  <Th>Date</Th>
                  <Th>Customer</Th>
                  <Th>Status</Th>
                  <Th>Payment</Th>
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
                    <td><PaymentPill status={o.paymentStatus} /></td>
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

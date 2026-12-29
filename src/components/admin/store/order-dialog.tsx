"use client";

import Image from "next/image";
import { useId, useState } from "react";
import { toast } from "sonner";
import { Dialog, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { countOf, formatPrice } from "@/lib/format";
import { ATTEMPT_LABEL, METHOD_LABEL, MOVEMENT_LABEL, NEXT_STATUS, PAYMENT_LABEL, REFUND_LABEL, STATUS_LABEL, orderLabel } from "@/lib/order-status";
import { trackingSchema } from "@/lib/schemas";
import { collectCashAction, refundOrderAction, saveTrackingAction, setOrderStatusAction } from "@/server/actions/admin";
import type { OrderStatus, OrderSummary, PaymentStatus, StaffOrder, Tracking } from "@/types";
import { AdminButton } from "../admin-ui";
import { AdminSwitch, ainput, alabel } from "../cms/fields";
import { AdminDialogContent, formatDateTime, Loading, Notice, Pill } from "../cms/ui";
import { attempt } from "./live";
import { useRead } from "./read";

const orderTone = (s: OrderStatus) => (s === "delivered" ? "solid" : s === "cancelled" || s === "returned" ? "danger" : s === "pending" ? "outline" : "muted");
export const OrderPill = ({ order }: { order: Pick<OrderSummary, "status" | "paymentMethod"> }) => <Pill tone={orderTone(order.status)}>{orderLabel(order)}</Pill>;
export const PaymentPill = ({ status }: { status: PaymentStatus }) => <Pill tone={status === "paid" ? "solid" : status === "failed" || status === "refund_due" ? "danger" : "muted"}>{PAYMENT_LABEL[status]}</Pill>;

const MOVE: Record<OrderStatus, string> = { pending: "", confirmed: "Confirm order", processing: "Start processing", shipped: "Mark as dispatched", delivered: "Mark as delivered", cancelled: "Cancel order", returned: "Mark as returned" };
const NOTE: Record<OrderStatus, string> = { pending: "", confirmed: "", processing: "", shipped: "", delivered: "", cancelled: "Reason for cancelling (the customer sees this)", returned: "Reason for the return (the customer sees this)" };
/** From packing on there is a parcel to follow. */
const TRACKED: OrderStatus[] = ["processing", "shipped", "delivered"];

type Reload = () => Promise<void>;

/** The next step, and the parcel's details. They share one form, so dispatching saves the details as well. */
function Handling({ order, reload }: { order: StaffOrder; reload: Reload }) {
  const [to, setTo] = useState<OrderStatus | null>(null);
  const [note, setNote] = useState("");
  const [restock, setRestock] = useState(true);
  const [cash, setCash] = useState(false);
  const [tracking, setTracking] = useState<Tracking>(order.tracking);
  const [busy, setBusy] = useState<"" | "status" | "tracking">("");
  const [problem, setProblem] = useState<{ field: string; text: string } | null>(null);
  const errorId = useId();

  // An online order is confirmed by its payment, never by hand.
  const moves = NEXT_STATUS[order.status].filter((s) => !(order.status === "pending" && order.paymentMethod === "razorpay" && s === "confirmed"));
  const tracked = TRACKED.includes(order.status);
  const changed = (["courier", "number", "url"] as const).some((k) => tracking[k].trim() !== order.tracking[k]);
  const back = to === "cancelled" || to === "returned";
  const owesCash = order.paymentMethod === "cod" && order.paymentStatus === "pending";
  const error = (field: string) => (problem?.field === field ? { "aria-invalid": true, "aria-describedby": errorId } : {});

  const checkedTracking = () => {
    const parsed = trackingSchema.safeParse(tracking);
    if (parsed.success) return parsed.data;
    setProblem({ field: String(parsed.error.issues[0].path[0]), text: parsed.error.issues[0].message });
    return null;
  };
  const move = async () => {
    if (!to) return;
    setProblem(null);
    if (to === "cancelled" && !note.trim()) return setProblem({ field: "note", text: "Enter why you're cancelling. The customer sees this." });
    const parcel = to === "shipped" ? checkedTracking() : undefined;
    if (parcel === null) return;
    setBusy("status");
    const res = await attempt(setOrderStatusAction({ id: order.id, from: order.status, to, note, restock: back && restock, cash: to === "delivered" && owesCash && cash, tracking: parcel }));
    if (res) toast.success(`Order ${order.number}: ${STATUS_LABEL[to].toLowerCase()}`);
    await reload();
    setBusy("");
  };
  const saveTracking = async () => {
    setProblem(null);
    const parcel = checkedTracking();
    if (!parcel) return;
    setBusy("tracking");
    const res = await attempt(saveTrackingAction(order.id, parcel));
    if (res) toast.success("Tracking information saved", { description: "The customer sees it in their order." });
    await reload();
    setBusy("");
  };
  if (!moves.length && !tracked) return null;

  const field = (key: keyof Tracking, label: string, placeholder: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <label className="block">
      <span className={alabel}>{label}</span>
      <input value={tracking[key]} placeholder={placeholder} autoComplete="off" onChange={(e) => setTracking({ ...tracking, [key]: e.target.value })} className={ainput} {...error(key)} {...props} />
      {problem?.field === key && <span id={errorId} role="alert" className="mt-1 block text-xs text-[#B42318]">{problem.text}</span>}
    </label>
  );
  return (
    <>
      {moves.length > 0 && (
        <section className="space-y-3 rounded-lg border border-[#EAEAEA] p-4" aria-label="Change status">
          <h3 className="text-sm font-semibold">Change status</h3>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Next step">
            {moves.map((s) => (
              <AdminButton
                key={s}
                type="button"
                variant="outline"
                aria-pressed={to === s}
                className={to === s ? "border-[#111] bg-[#F2F2F2]" : ""}
                onClick={() => {
                  setTo(to === s ? null : s);
                  setProblem(null);
                }}
              >
                {MOVE[s]}
              </AdminButton>
            ))}
          </div>
          {to && (
            <>
              <label className="block">
                <span className={alabel}>{NOTE[to] || "Note for the customer (optional)"}</span>
                <input value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} className={ainput} {...error("note")} />
                {problem?.field === "note" && <span id={errorId} role="alert" className="mt-1 block text-xs text-[#B42318]">{problem.text}</span>}
              </label>
              {to === "shipped" && <p className="text-xs text-[#666]">{tracking.courier.trim() ? "The shipment details below are saved with it." : "Add the courier and tracking number below so the customer can follow the parcel. You can also add them later."}</p>}
              {to === "delivered" && owesCash && (
                <label className="flex min-h-11 items-center gap-3 text-sm">
                  <input type="checkbox" checked={cash} onChange={(e) => setCash(e.target.checked)} className="size-5 accent-[#111]" /> {formatPrice(order.total)} in cash was collected
                </label>
              )}
              {back && (
                <div className="flex items-center justify-between gap-3 text-sm">
                  <span>{to === "cancelled" && order.status === "pending" ? "The pieces go back into stock" : "Put the pieces back into stock"}</span>
                  {!(to === "cancelled" && order.status === "pending") && <AdminSwitch checked={restock} label="Put the pieces back into stock" onChange={setRestock} />}
                </div>
              )}
              {back && order.paymentStatus === "paid" && <p className="text-xs text-[#666]">The payment is then marked “{PAYMENT_LABEL.refund_due}”, and you can refund it here.</p>}
              <AdminButton type="button" variant={back ? "danger" : "primary"} disabled={busy !== ""} onClick={() => void move()}>
                {busy === "status" ? "Saving…" : MOVE[to]}
              </AdminButton>
            </>
          )}
        </section>
      )}
      {tracked && (
        <form
          noValidate
          aria-label="Shipment and tracking"
          className="space-y-3 rounded-lg border border-[#EAEAEA] p-4"
          onSubmit={(e) => {
            e.preventDefault();
            void saveTracking();
          }}
        >
          <h3 className="text-sm font-semibold">Shipment &amp; tracking information</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            {field("courier", "Courier service", "For example India Post", { maxLength: 60 })}
            {field("number", "Tracking number", "Number on the parcel", { maxLength: 60 })}
          </div>
          {field("url", "Tracking website", "https://…", { type: "url", inputMode: "url", maxLength: 500 })}
          <AdminButton type="submit" variant="outline" disabled={busy !== "" || !changed}>
            {busy === "tracking" ? "Saving…" : "Save tracking information"}
          </AdminButton>
        </form>
      )}
    </>
  );
}

function Cash({ order, reload }: { order: StaffOrder; reload: Reload }) {
  const [sure, setSure] = useState(false);
  const [busy, setBusy] = useState(false);
  if (order.paymentMethod !== "cod" || order.paymentStatus !== "pending" || !["shipped", "delivered"].includes(order.status)) return null;
  const run = async () => {
    setBusy(true);
    const res = await attempt(collectCashAction(order.id));
    if (res) toast.success(`Order ${order.number}: cash collected`);
    await reload();
    setBusy(false);
    setSure(false);
  };
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#EAEAEA] bg-[#FAFAFA] p-4 text-sm">
      <p>
        <strong className="font-semibold">{formatPrice(order.total)}</strong> to collect in cash.
      </p>
      <div className="flex flex-wrap gap-2">
        {sure && (
          <AdminButton type="button" variant="outline" disabled={busy} onClick={() => setSure(false)}>
            Not yet
          </AdminButton>
        )}
        <AdminButton type="button" disabled={busy} onClick={() => (sure ? void run() : setSure(true))}>
          {busy ? "Saving…" : sure ? `Yes, ${formatPrice(order.total)} was collected` : "Mark cash collected"}
        </AdminButton>
      </div>
    </div>
  );
}

function RefundForm({ order, reload }: { order: StaffOrder; reload: Reload }) {
  const [sure, setSure] = useState(false);
  const [busy, setBusy] = useState(false);
  if (order.paymentStatus !== "refund_due") return null;
  const box = "space-y-3 rounded-lg border border-[#F0D9A8] bg-[#FFFAEB] p-4 text-sm text-[#6B4A00]";
  if (order.refunds.some((r) => r.status === "pending")) {
    return <p className={box}>The refund of {formatPrice(order.total)} is on its way. It&apos;s marked as refunded once Razorpay confirms it.</p>;
  }
  const cash = order.paymentMethod === "cod";
  const failed = order.refunds.some((r) => r.status === "failed");
  const run = async () => {
    setBusy(true);
    const res = await attempt(refundOrderAction(order.id));
    if (res) toast.success(res.data.pending ? "Refund started. The bank confirms it later." : cash ? "Cash refund recorded" : "Refund sent");
    await reload();
    setBusy(false);
    setSure(false);
  };
  return (
    <div className={box}>
      <p>
        <strong className="font-semibold">{formatPrice(order.total)} to refund.</strong> {failed && "The last refund didn't go through. "}
        {cash ? "Return the money yourself, then record it here." : "Razorpay returns it to the way the customer paid. This can't be undone."}
      </p>
      <div className="flex flex-wrap gap-2">
        {sure && (
          <AdminButton type="button" variant="outline" disabled={busy} onClick={() => setSure(false)}>
            Cancel
          </AdminButton>
        )}
        <AdminButton type="button" disabled={busy} onClick={() => (sure ? void run() : setSure(true))}>
          {busy ? "Working…" : sure ? `Yes, ${cash ? "record" : "refund"} ${formatPrice(order.total)}` : cash ? "Record cash refund" : failed ? "Try the refund again" : "Refund"}
        </AdminButton>
      </div>
    </div>
  );
}

const Heading = ({ children }: { children: React.ReactNode }) => <h3 className="mb-2 text-sm font-semibold">{children}</h3>;
const Fact = ({ label, children, code }: { label: string; children: React.ReactNode; code?: boolean }) => (
  <div>
    <dt className="text-xs text-[#666]">{label}</dt>
    <dd className={code ? "font-mono text-xs leading-6 break-all" : "font-medium"}>{children}</dd>
  </div>
);

function Payment({ order }: { order: StaffOrder }) {
  const p = order.payment;
  // Money that arrived twice, or not in full, isn't part of this order: only the Razorpay dashboard can return it.
  const odd = order.attempts.filter((a) => a.status === "duplicate" || a.status === "mismatch");
  return (
    <section>
      <Heading>Payment &amp; order references</Heading>
      <dl className="grid gap-x-4 gap-y-2 text-sm sm:grid-cols-2">
        <Fact label="Method">{METHOD_LABEL[order.paymentMethod]}{p.method && order.paymentMethod === "razorpay" && ` · ${p.method}`}</Fact>
        <Fact label="Payment status">{PAYMENT_LABEL[order.paymentStatus]}</Fact>
        {p.paidAt && <Fact label="Paid on">{formatDateTime(p.paidAt)}</Fact>}
        {p.refunded > 0 && <Fact label="Refunded">{formatPrice(p.refunded)}</Fact>}
        {p.providerOrderId && <Fact label="Razorpay order ID" code>{p.providerOrderId}</Fact>}
        {p.providerId && <Fact label="Razorpay payment ID" code>{p.providerId}</Fact>}
      </dl>
      {p.failureReason && order.paymentStatus === "failed" && <p className="mt-2 text-sm text-[#B42318]">{p.failureReason}</p>}
      {odd.length > 0 && (
        <div className="mt-3">
          <Notice tone="warning">
            {odd.map((a, i) => (
              <p key={i}>
                {a.status === "duplicate" ? "The customer paid a second time" : "A payment of a different amount arrived"}: {formatPrice(a.amount)}, payment <span className="font-mono text-xs break-all">{a.reference}</span>. Refund this one in your Razorpay dashboard.
              </p>
            ))}
          </Notice>
        </div>
      )}
      {order.attempts.length > 0 && (
        <ul className="mt-3 divide-y divide-[#EAEAEA] border-y border-[#EAEAEA] text-sm" aria-label="Payment attempts">
          {order.attempts.map((a, i) => (
            <li key={i} className="flex flex-wrap justify-between gap-x-3 py-2">
              <span>
                {ATTEMPT_LABEL[a.status]}
                {a.reason && <span className="text-[#666]"> · {a.reason}</span>}
              </span>
              <span className="tabular-nums">{formatPrice(a.amount)}</span>
              <span className="w-full text-xs text-[#666]">
                {formatDateTime(a.date)}
                {a.method && ` · ${a.method}`}
                {a.reference && <span className="font-mono break-all"> · {a.reference}</span>}
              </span>
            </li>
          ))}
        </ul>
      )}
      {order.refunds.length > 0 && (
        <ul className="mt-3 divide-y divide-[#EAEAEA] border-y border-[#EAEAEA] text-sm" aria-label="Refunds">
          {order.refunds.map((r, i) => (
            <li key={i} className="flex flex-wrap justify-between gap-x-3 py-2">
              <span className={r.status === "failed" ? "text-[#B42318]" : ""}>{REFUND_LABEL[r.status]}</span>
              <span className="tabular-nums">{formatPrice(r.amount)}</span>
              <span className="w-full text-xs text-[#666]">
                {formatDateTime(r.processedAt || r.date)}
                {r.reference && <span className="font-mono break-all"> · {r.reference}</span>}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function OrderBody({ order, reload }: { order: StaffOrder; reload: Reload }) {
  const a = order.address;
  const by = { "": "", expired: "Not paid in time", customer: "Cancelled by the customer", store: "Cancelled by the store" }[order.cancelReason];
  return (
    <>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <OrderPill order={order} /> <PaymentPill status={order.paymentStatus} />
        <span className="text-[#666]">{METHOD_LABEL[order.paymentMethod]}</span>
      </div>
      {order.status === "cancelled" && (
        <p className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm break-words text-[#B42318]">
          <strong className="font-semibold">{by || "Cancelled"}.</strong> {order.cancelReason !== "expired" && order.cancelNote}
        </p>
      )}
      <Handling key={`${order.status}:${JSON.stringify(order.tracking)}`} order={order} reload={reload} />
      <Cash order={order} reload={reload} />
      <RefundForm order={order} reload={reload} />
      <div className="grid gap-4 text-sm sm:grid-cols-2">
        <section>
          <Heading>Customer</Heading>
          <p className="font-medium">{order.customerName}</p>
          <p className="break-words text-[#666]">
            <a href={`mailto:${order.customerEmail}`} className="hover:underline touch:inline-block touch:py-2">{order.customerEmail}</a>
            <br />
            <a href={`tel:${order.customerPhone}`} className="hover:underline touch:inline-block touch:py-2">{order.customerPhone}</a>
          </p>
        </section>
        <section>
          <Heading>Deliver to ({order.delivery})</Heading>
          <p className="font-medium">{a.fullName}</p>
          <p className="break-words text-[#666]">
            {a.line1}
            {a.line2 && `, ${a.line2}`}
            <br />
            {a.city}, {a.state} {a.pincode}
            <br />
            {a.phone}
          </p>
        </section>
      </div>
      <section>
        <Heading>Products ({countOf(order.items.reduce((n, i) => n + i.quantity, 0), "piece")})</Heading>
        <ul className="divide-y divide-[#EAEAEA] border-y border-[#EAEAEA]">
          {order.items.map((it, i) => (
            <li key={i} className="flex items-center gap-3 py-3 text-sm">
              <span className="relative h-14 w-11 shrink-0 overflow-hidden rounded bg-[#F2F2F2]">{it.image && <Image src={it.image} alt="" fill sizes="44px" className="object-cover" />}</span>
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{it.name}</span>
                <span className="text-xs text-[#666]">
                  Size {it.size}
                  {it.color !== "Default" && ` · ${it.color}`} · {it.quantity} × {formatPrice(it.price)}
                  {it.sku && ` · ${it.sku}`}
                </span>
              </span>
              <span className="tabular-nums">{formatPrice(it.price * it.quantity)}</span>
            </li>
          ))}
        </ul>
      </section>
      <dl className="space-y-1 text-sm [&_div]:flex [&_div]:justify-between">
        <div><dt className="text-[#666]">Subtotal</dt><dd>{formatPrice(order.subtotal)}</dd></div>
        {order.discount > 0 && <div><dt className="text-[#666]">Discount{order.couponCode && ` (${order.couponCode})`}</dt><dd>−{formatPrice(order.discount)}</dd></div>}
        <div><dt className="text-[#666]">Shipping</dt><dd>{order.shipping ? formatPrice(order.shipping) : "Free"}</dd></div>
        {order.fees > 0 && <div><dt className="text-[#666]">Fees</dt><dd>{formatPrice(order.fees)}</dd></div>}
        <div className="font-semibold"><dt>Total</dt><dd>{formatPrice(order.total)}</dd></div>
      </dl>
      <Payment order={order} />
      {order.stock.length > 0 && (
        <section>
          <Heading>Stock changes</Heading>
          <ul className="space-y-2 text-sm">
            {order.stock.map((m) => (
              <li key={m.id} className="grid gap-x-3 sm:grid-cols-[170px_1fr]">
                <span className="text-[#666]">{formatDateTime(m.date)}</span>
                <span>
                  {MOVEMENT_LABEL[m.kind]}: {m.option} <strong className="font-semibold tabular-nums">{m.change > 0 ? "+" : "−"}{Math.abs(m.change)}</strong> <span className="text-[#666] tabular-nums">({m.previous} → {m.quantity})</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section>
        <Heading>History</Heading>
        <ol className="space-y-2 text-sm">
          {order.timeline.map((t, i) => (
            <li key={i} className="grid gap-x-3 sm:grid-cols-[170px_1fr]">
              <span className="text-[#666]">{formatDateTime(t.date)}</span>
              <span className="min-w-0 break-words">
                {orderLabel({ status: t.status, paymentMethod: order.paymentMethod })}
                {t.by && <span className="text-[#666]"> · {t.by}</span>}
                {t.note && <span className="block text-xs text-[#666]">{t.note}</span>}
              </span>
            </li>
          ))}
        </ol>
      </section>
    </>
  );
}

export function OrderDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { data: order, error, reload } = useRead("order", id, ["order"]);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <AdminDialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="text-lg font-semibold">{order ? `Order ${order.number}` : "Order"}</DialogTitle>
          <DialogDescription className="text-sm text-[#666]">{order ? `Placed ${formatDateTime(order.date)}` : "Loading…"}</DialogDescription>
        </DialogHeader>
        {error && <Notice tone="warning">{error}</Notice>}
        {!order && !error && <Loading className="h-64" />}
        {order && <OrderBody order={order} reload={reload} />}
      </AdminDialogContent>
    </Dialog>
  );
}

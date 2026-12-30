"use client";

import { AlertCircle, ArrowLeft, ArrowUpRight, Banknote, Copy, Lock, Printer, Truck, XCircle } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { useSettings } from "@/cms/client/site-context";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { formatDate, formatDateTime, formatPrice } from "@/lib/format";
import { ATTEMPT_LABEL, METHOD_LABEL, PAYMENT_LABEL, REFUND_LABEL } from "@/lib/order-status";
import { payForOrder } from "@/lib/razorpay-checkout";
import { call, showError } from "@/lib/call";
import { cancelOrderAction } from "@/server/actions/shop";
import type { Order } from "@/types";
import { WhatsApp } from "../shared/icons";
import { LuxeButton, LuxeLink } from "../shared/luxe-button";
import { ReturnPolicy } from "../shared/return-policy";
import { OrderTracker, StatusPill } from "./order-ui";

const Row = ({ label, value, className }: { label: string; value: string; className?: string }) => (
  <div className={`flex justify-between gap-4 ${className ?? ""}`}>
    <dt className="text-taupe">{label}</dt>
    <dd className="text-right">{value}</dd>
  </div>
);

function Cancelled({ order }: { order: Order }) {
  const by = { "": "This order was cancelled.", expired: "This order was cancelled because it wasn't paid in time.", customer: "You cancelled this order.", store: "The store cancelled this order." }[order.cancelReason];
  const own = order.cancelReason === "customer" && order.cancelNote === "Cancelled by the customer.";
  return (
    <section className="flex gap-3 border border-destructive/30 bg-destructive/5 p-5 text-sm sm:p-6" aria-label="Cancellation">
      <XCircle className="mt-0.5 size-5 shrink-0 text-destructive" />
      <div className="min-w-0 space-y-1">
        <p className="font-medium text-destructive">{by}</p>
        {order.cancelNote && order.cancelReason !== "expired" && !own && <p className="break-words">Reason: {order.cancelNote}</p>}
        <p className="text-ink/75">{order.paymentStatus === "refund_due" ? "Your payment will be refunded. You can follow it below." : order.paymentStatus === "refunded" ? "Your payment has been refunded." : "You haven't been charged."}</p>
      </div>
    </section>
  );
}

function Shipment({ tracking: t }: { tracking: Order["tracking"] }) {
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(t.number);
      toast("Tracking number copied");
    } catch {
      toast.error("Your browser didn't allow copying. Select the number instead.");
    }
  };
  return (
    <section className="flex flex-wrap items-center justify-between gap-5 bg-paper p-5 sm:p-6" aria-label="Shipment">
      <div className="flex min-w-0 items-start gap-3">
        <Truck className="mt-0.5 size-5 shrink-0 stroke-[1.3] text-olive" />
        <dl className="min-w-0 space-y-1 text-sm">
          <div className="flex flex-wrap gap-x-2">
            <dt className="text-taupe">Courier</dt>
            <dd>{t.courier}</dd>
          </div>
          {t.number && (
            <div className="flex flex-wrap items-center gap-x-2">
              <dt className="text-taupe">Tracking number</dt>
              <dd className="flex min-w-0 items-center font-medium break-all">
                {t.number}
                <button type="button" onClick={copy} aria-label="Copy the tracking number" className="-my-2 inline-flex size-11 shrink-0 items-center justify-center text-taupe hover:text-ink print:hidden">
                  <Copy className="size-3.5" />
                </button>
              </dd>
            </div>
          )}
        </dl>
      </div>
      {t.url && (
        <a href={t.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 border border-ink px-5 text-sm transition-colors hover:bg-ink hover:text-ivory print:hidden">
          Track your parcel <ArrowUpRight className="size-4" />
        </a>
      )}
    </section>
  );
}

/** Method, state, every try to pay and every refund. */
function PaymentPanel({ order }: { order: Order }) {
  const cash = order.paymentMethod === "cod";
  // An open window isn't a result yet, and the payment itself is already named above.
  const tries = order.attempts.filter((a) => a.status !== "started" && !(cash && a.status === "paid"));
  return (
    <div className="bg-paper p-6">
      <h3 className="eyebrow mb-4">Payment</h3>
      <dl className="space-y-2 text-sm">
        <Row label="Method" value={METHOD_LABEL[order.paymentMethod]} />
        <Row label="Status" value={PAYMENT_LABEL[order.paymentStatus]} />
        {order.payment.paidAt && <Row label="Paid on" value={formatDateTime(order.payment.paidAt)} />}
        {cash && order.paymentStatus === "pending" && <Row label="To pay on delivery" value={formatPrice(order.total)} className="font-medium" />}
        {order.payment.refunded > 0 && <Row label="Refunded" value={formatPrice(order.payment.refunded)} />}
      </dl>
      {tries.length > 0 && (
        <>
          <p className="mt-5 mb-2 text-xs font-medium">Payment history</p>
          <ul className="space-y-2 text-xs">
            {tries.map((a, i) => (
              <li key={i}>
                <p className="flex justify-between gap-3">
                  <span>{ATTEMPT_LABEL[a.status]}</span>
                  <span className="tabular-nums">{formatPrice(a.amount)}</span>
                </p>
                <p className="text-taupe">{formatDateTime(a.date)}{a.reason && ` · ${a.reason}`}</p>
              </li>
            ))}
          </ul>
        </>
      )}
      {(order.refunds.length > 0 || order.paymentStatus === "refund_due") && (
        <>
          <p className="mt-5 mb-2 text-xs font-medium">Refund</p>
          <ul className="space-y-2 text-xs">
            {!order.refunds.some((r) => r.status !== "failed") && order.paymentStatus === "refund_due" && <li>Our team is preparing your refund of {formatPrice(order.total)}.</li>}
            {order.refunds.filter((r) => r.status !== "failed").map((r, i) => (
              <li key={i}>
                <p className="flex justify-between gap-3">
                  <span>{REFUND_LABEL[r.status]}</span>
                  <span className="tabular-nums">{formatPrice(r.amount)}</span>
                </p>
                <p className="break-all text-taupe">
                  {formatDateTime(r.processedAt || r.date)}
                  {r.reference && ` · Reference ${r.reference}`}
                </p>
                {!cash && <p className="text-taupe">{r.status === "pending" ? "Waiting for the bank's confirmation." : "Banks can take a few working days to show it."}</p>}
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

export function OrderDetail({ order, canPay }: { order: Order; canPay: boolean }) {
  const router = useRouter();
  const store = useSettings().store;
  const [busy, start] = useTransition();
  const [confirm, setConfirm] = useState(false);
  const [reason, setReason] = useState("");
  const pending = order.status === "pending";
  const unpaid = pending && order.paymentMethod === "razorpay";

  const pay = () =>
    start(async () => {
      const r = await payForOrder(order.id, store);
      if (r.status === "paid") toast.success("Payment received", { description: "Thank you. Your order is confirmed." });
      else if (r.status === "checking") toast("We're checking your payment", { description: "This page updates as soon as it's confirmed." });
      else toast.error(r.message);
      router.refresh();
    });
  const cancel = () =>
    start(async () => {
      const r = await call(cancelOrderAction(order.id, reason));
      setConfirm(false);
      if (r.ok) toast("Order cancelled");
      else showError(r);
      router.refresh();
    });

  return (
    <div className="space-y-10">
      <div>
        <Link href="/account/orders" className="eyebrow inline-flex min-h-11 items-center gap-2 text-[11px] text-ink/70 hover:text-ink print:hidden">
          <ArrowLeft className="size-3.5" /> All orders
        </Link>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-3xl sm:text-4xl">Order #{order.number}</h2>
            <p className="mt-1 text-sm text-taupe">
              Placed {formatDate(order.date, { day: "numeric", month: "long", year: "numeric" })} · {METHOD_LABEL[order.paymentMethod]}
            </p>
          </div>
          <StatusPill order={order} />
        </div>
      </div>

      {unpaid && (
        <section className="border border-clay/40 bg-paper p-5 sm:p-6" aria-label="Payment needed">
          <p className="flex gap-2.5 text-sm">
            <AlertCircle className="mt-0.5 size-4 shrink-0 text-clay" />
            <span>
              {order.paymentStatus === "failed" ? <strong className="font-medium">Your last payment didn&apos;t go through. You can try again; your order stays the same.</strong> : <>This order isn&apos;t paid yet.</>}{" "}
              {order.expiresAt && <>We&apos;re holding your pieces until {formatDate(order.expiresAt, { hour: "numeric", minute: "2-digit" })}. </>}
              If you have already paid, this page updates by itself. Please don&apos;t pay twice.
            </span>
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <LuxeButton onClick={pay} disabled={busy || !canPay}>
              <Lock /> {busy ? "Please wait…" : `${order.paymentStatus === "failed" ? "Try again" : "Pay"} · ${formatPrice(order.total)}`}
            </LuxeButton>
          </div>
          {!canPay && <p className="mt-3 text-xs text-destructive">Online payment isn&apos;t available right now. Please try again later or contact us.</p>}
        </section>
      )}
      {pending && order.paymentMethod === "cod" && (
        <section className="flex gap-3 bg-paper p-5 text-sm sm:p-6" aria-label="Cash on delivery">
          <Banknote className="mt-0.5 size-5 shrink-0 stroke-[1.3] text-olive" />
          <p>
            Thank you, we&apos;ve received your order and will confirm it shortly. Please keep <strong className="font-medium">{formatPrice(order.total)}</strong> ready for the delivery.
          </p>
        </section>
      )}
      {order.status === "cancelled" && <Cancelled order={order} />}
      {order.tracking.courier && ["shipped", "delivered", "returned"].includes(order.status) && <Shipment tracking={order.tracking} />}

      <section className="border border-ink/10 p-5 sm:p-8">
        <h3 className="eyebrow mb-8">Progress</h3>
        <OrderTracker order={order} />
      </section>

      <section className="grid items-start gap-6 lg:grid-cols-[1fr_320px]">
        <div className="border border-ink/10 p-5 sm:p-6">
          <h3 className="eyebrow mb-4">Items</h3>
          <ul className="divide-y divide-ink/10">
            {order.items.map((it) => (
              <li key={it.productId + it.size + it.color} className="flex gap-4 py-4">
                <div className="relative h-24 w-18 shrink-0 overflow-hidden bg-sand">{it.image && <Image src={it.image} alt={it.name} fill sizes="72px" className="object-cover" />}</div>
                <div className="min-w-0 flex-1">
                  <Link href={`/product/${it.slug}`} className="font-display text-lg leading-tight hover:text-olive">
                    {it.name}
                  </Link>
                  <p className="mt-1 text-xs text-taupe">
                    Size {it.size}
                    {it.color !== "Default" && ` · ${it.color}`} · {it.quantity} × {formatPrice(it.price)}
                  </p>
                </div>
                <p className="text-sm tabular-nums">{formatPrice(it.price * it.quantity)}</p>
              </li>
            ))}
          </ul>
        </div>
        <div className="space-y-6">
          <div className="bg-paper p-6">
            <h3 className="eyebrow mb-4">Summary</h3>
            <dl className="space-y-2 text-sm">
              <Row label="Subtotal" value={formatPrice(order.subtotal)} />
              {order.discount > 0 && <Row label={`Discount${order.couponCode && ` (${order.couponCode})`}`} value={`−${formatPrice(order.discount)}`} className="text-olive" />}
              <Row label="Shipping" value={order.shipping ? formatPrice(order.shipping) : "Free"} />
              {order.fees > 0 && <Row label="Fees" value={formatPrice(order.fees)} />}
              <div className="flex justify-between border-t border-ink/10 pt-3 font-display text-2xl">
                <dt>Total</dt>
                <dd>{formatPrice(order.total)}</dd>
              </div>
            </dl>
            <ReturnPolicy className="mt-3" />
          </div>
          <PaymentPanel order={order} />
          <div className="bg-paper p-6">
            <h3 className="eyebrow mb-3">Delivering to</h3>
            <address className="text-sm leading-relaxed not-italic text-ink/80">
              {order.address.fullName}
              <br />
              {order.address.line1}
              {order.address.line2 && <>, {order.address.line2}</>}
              <br />
              {order.address.city}, {order.address.state} {order.address.pincode}
              <br />
              +91 {order.address.phone}
            </address>
          </div>
          <div className="grid gap-3 print:hidden">
            <LuxeButton variant="outline" size="sm" onClick={() => window.print()}>
              <Printer /> Print order
            </LuxeButton>
            <LuxeLink href={store.whatsapp} size="sm">
              <WhatsApp /> Need help?
            </LuxeLink>
            {pending && (
              <button type="button" onClick={() => setConfirm(true)} className="min-h-11 text-sm text-destructive underline-offset-4 hover:underline">
                Cancel order
              </button>
            )}
          </div>
        </div>
      </section>

      <Dialog open={confirm} onOpenChange={setConfirm}>
        <DialogContent className="max-w-[calc(100%-2rem)] rounded-none bg-ivory p-8 sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display text-3xl font-medium">Cancel this order?</DialogTitle>
            <DialogDescription>Your pieces go back on sale. You can always place a new order.</DialogDescription>
          </DialogHeader>
          <label className="block text-sm">
            Why are you cancelling? (optional)
            <textarea value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} rows={3} className="mt-2 w-full border border-ink/20 bg-transparent p-3 text-sm outline-none focus:border-ink touch:text-base" />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <LuxeButton variant="outline" onClick={() => setConfirm(false)}>Keep it</LuxeButton>
            <LuxeButton onClick={cancel} disabled={busy}>{busy ? "Cancelling…" : "Cancel order"}</LuxeButton>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

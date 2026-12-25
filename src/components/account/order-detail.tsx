"use client";

import { AlertCircle, ArrowLeft, Lock, MessageCircle, Printer } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { useSettings } from "@/cms/client/site-context";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { formatDate, formatPrice } from "@/lib/format";
import { METHOD_LABEL, PAYMENT_LABEL } from "@/lib/order-status";
import { payForOrder } from "@/lib/razorpay-checkout";
import { cancelOrderAction } from "@/server/actions/shop";
import type { Order } from "@/types";
import { LuxeButton, LuxeLink } from "../shared/luxe-button";
import { OrderTracker, StatusPill } from "./order-ui";

const Row = ({ label, value, className }: { label: string; value: string; className?: string }) => (
  <div className={`flex justify-between ${className ?? ""}`}>
    <dt className="text-taupe">{label}</dt>
    <dd>{value}</dd>
  </div>
);

export function OrderDetail({ order, canPay }: { order: Order; canPay: boolean }) {
  const router = useRouter();
  const store = useSettings().store;
  const [busy, start] = useTransition();
  const [confirm, setConfirm] = useState(false);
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
      const r = await cancelOrderAction(order.id).catch(() => ({ ok: false as const, error: "We couldn't reach the store. Please try again." }));
      setConfirm(false);
      if (r.ok) toast("Order cancelled");
      else toast.error(r.error);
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
              This order isn&apos;t paid yet.{" "}
              {order.expiresAt && <>We&apos;re holding your pieces until {formatDate(order.expiresAt, { hour: "numeric", minute: "2-digit" })}. </>}
              If you have already paid, this page updates by itself. Please don&apos;t pay twice.
            </span>
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <LuxeButton onClick={pay} disabled={busy || !canPay}>
              <Lock /> {busy ? "Please wait…" : `Pay ${formatPrice(order.total)}`}
            </LuxeButton>
          </div>
        </section>
      )}

      <section className="border border-ink/10 p-5 sm:p-8">
        <h3 className="eyebrow mb-8">Tracking</h3>
        <OrderTracker order={order} />
      </section>

      <section className="grid gap-6 lg:grid-cols-[1fr_320px]">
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
                    {it.color !== "Default" && ` · ${it.color}`} · Qty {it.quantity}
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
              <Row label="Payment" value={PAYMENT_LABEL[order.paymentStatus]} />
            </dl>
          </div>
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
            <LuxeLink href="/contact" size="sm">
              <MessageCircle /> Need help?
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
          <div className="grid grid-cols-2 gap-3">
            <LuxeButton variant="outline" onClick={() => setConfirm(false)}>Keep it</LuxeButton>
            <LuxeButton onClick={cancel} disabled={busy}>{busy ? "Cancelling…" : "Cancel order"}</LuxeButton>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

"use client";

import { motion } from "motion/react";
import { Check, ChevronRight, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { countOf, formatDate, formatDateTime, formatPrice } from "@/lib/format";
import { cn } from "@/lib/utils";
import { METHOD_LABEL, ORDER_STEPS, orderLabel, PAYMENT_LABEL, reachedSteps, STATUS_LABEL } from "@/lib/order-status";
import type { Order, OrderLine, OrderStatus, OrderSummary } from "@/types";

const SHORT: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" };

const STATUS_TONE: Record<OrderStatus, string> = {
  pending: "bg-beige/30 text-ink",
  confirmed: "bg-sand text-ink",
  processing: "bg-sand text-ink",
  shipped: "bg-olive/10 text-olive",
  delivered: "bg-olive text-ivory",
  cancelled: "bg-destructive/10 text-destructive",
  returned: "bg-ink/10 text-ink",
};

export function StatusPill({ order, className }: { order: Pick<OrderSummary, "status" | "paymentMethod">; className?: string }) {
  return <span className={cn("inline-flex items-center px-2.5 py-1 text-[11px] font-medium tracking-[0.16em] uppercase", STATUS_TONE[order.status], className)}>{orderLabel(order)}</span>;
}

export function OrderCard({ order }: { order: OrderSummary & { items: OrderLine[] } }) {
  return (
    <Link href={`/account/orders/${order.id}`} className="group block border border-ink/10 bg-paper p-5 transition-all duration-500 hover:border-ink/30 hover:shadow-[0_20px_40px_-30px_rgba(22,21,19,0.4)] sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="eyebrow text-taupe">Order #{order.number}</p>
          <p className="mt-1 text-sm">Placed {formatDate(order.date)}</p>
        </div>
        <StatusPill order={order} />
      </div>
      <div className="mt-5 flex items-center gap-3">
        {order.items.slice(0, 3).map((it) => (
          <div key={it.productId + it.size + it.color} className="relative h-20 w-15 overflow-hidden bg-sand">
            {it.image && <Image src={it.image} alt={it.name} fill sizes="60px" className="object-cover" />}
          </div>
        ))}
        <div className="ml-auto text-right">
          <p className="text-xs text-taupe">{countOf(order.items.reduce((n, i) => n + i.quantity, 0), "item")}</p>
          <p className="font-display text-2xl">{formatPrice(order.total)}</p>
        </div>
        <ChevronRight className="size-4 text-taupe transition-transform group-hover:translate-x-1" />
      </div>
      <p className="mt-4 border-t border-ink/10 pt-3 text-xs text-taupe">
        {METHOD_LABEL[order.paymentMethod]} · Payment: {PAYMENT_LABEL[order.paymentStatus]}
      </p>
    </Link>
  );
}

/** The way of an order: what is done, where it is now and what comes next. A cancelled or returned order ends where it stopped. */
export function OrderTracker({ order }: { order: Order }) {
  const at = reachedSteps(order);
  const ended = order.status === "cancelled" || order.status === "returned";
  const steps: OrderStatus[] = ended ? [...ORDER_STEPS.filter((s) => at.has(s)), order.status] : [...ORDER_STEPS];
  const now = steps.indexOf(order.status);
  return (
    <div>
      <ol className="flex flex-col sm:flex-row" aria-label="Order progress">
        {steps.map((s, i) => {
          const current = i === now;
          const cancelled = s === "cancelled";
          // A delivered order has nothing left to wait for.
          const done = i < now || (current && (s === "delivered" || s === "returned"));
          const date = at.get(s);
          return (
            <li key={s} aria-current={current ? "step" : undefined} className="relative flex gap-4 pb-7 last:pb-0 sm:flex-1 sm:flex-col sm:items-center sm:gap-0 sm:pb-0 sm:text-center">
              {i < steps.length - 1 && <span aria-hidden className={cn("absolute top-8 bottom-0 left-[15.5px] w-px sm:top-4 sm:bottom-auto sm:left-1/2 sm:h-px sm:w-full", i < now ? (ended && i === now - 1 && order.status === "cancelled" ? "bg-destructive/40" : "bg-olive") : "bg-ink/15")} />}
              <motion.span
                initial={{ scale: 0.7, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ delay: 0.1 + i * 0.08 }}
                className={cn(
                  "relative flex size-8 shrink-0 items-center justify-center rounded-full border text-xs",
                  cancelled ? "border-destructive bg-destructive text-ivory" : done ? "border-olive bg-olive text-ivory" : current ? "border-olive bg-ivory text-olive ring-4 ring-olive/15" : "border-ink/15 bg-ivory text-taupe",
                )}
              >
                {cancelled ? <X className="size-3.5" /> : done ? <Check className="size-3.5" /> : i + 1}
              </motion.span>
              <div className="min-w-0 pt-1 sm:mt-3 sm:px-1.5 sm:pt-0">
                <p className={cn("text-sm leading-tight", cancelled ? "font-medium text-destructive" : current ? "font-medium text-ink" : done ? "text-ink" : "text-taupe")}>
                  {STATUS_LABEL[s]}
                  <span className="sr-only">{done || cancelled ? "" : current ? " (current step)" : " (not reached yet)"}</span>
                </p>
                {date && <p className="mt-1 text-xs leading-snug text-taupe">{formatDate(date, SHORT)}</p>}
                {current && s === "pending" && order.paymentMethod === "razorpay" && <p className="mt-1 text-xs text-clay">Awaiting payment</p>}
              </div>
            </li>
          );
        })}
      </ol>
      <h4 className="eyebrow mt-10 mb-5 text-taupe">Updates</h4>
      <ul className="space-y-5 border-l border-ink/10 pl-6">
        {[...order.timeline].reverse().map((t, i) => (
          <li key={i} className="relative">
            <span className={cn("absolute top-1 -left-[29px] size-2.5 rounded-full ring-4 ring-ivory", t.status === "cancelled" ? "bg-destructive" : "bg-olive")} />
            <p className="text-sm font-medium">{STATUS_LABEL[t.status]}</p>
            {t.note && <p className="text-sm break-words text-ink/75">{t.note}</p>}
            <p className="text-xs text-taupe">{formatDateTime(t.date)}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}

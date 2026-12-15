"use client";

import { motion } from "motion/react";
import { Check, ChevronRight, Package } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { formatDate, formatPrice } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Order, OrderStatus } from "@/types";

export const STATUS_LABEL: Record<OrderStatus, string> = {
  pending: "Awaiting payment",
  confirmed: "Confirmed",
  packed: "Packed",
  shipped: "Shipped",
  out_for_delivery: "Out for delivery",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

export const STATUS_TONE: Record<OrderStatus, string> = {
  pending: "bg-beige/30 text-ink",
  confirmed: "bg-sand text-ink",
  packed: "bg-sand text-ink",
  shipped: "bg-olive/10 text-olive",
  out_for_delivery: "bg-olive/15 text-olive",
  delivered: "bg-olive text-ivory",
  cancelled: "bg-destructive/10 text-destructive",
};

export function StatusPill({ status, className }: { status: OrderStatus; className?: string }) {
  return <span className={cn("inline-flex items-center px-2.5 py-1 text-[10px] font-medium tracking-[0.16em] uppercase", STATUS_TONE[status], className)}>{STATUS_LABEL[status]}</span>;
}

export function OrderCard({ order }: { order: Order }) {
  return (
    <Link href={`/account/orders/${order.id}`} className="group block border border-ink/10 bg-paper p-5 transition-all duration-500 hover:border-ink/30 hover:shadow-[0_20px_40px_-30px_rgba(22,21,19,0.4)] sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="eyebrow text-taupe">Order #{order.number}</p>
          <p className="mt-1 text-sm">Placed {formatDate(order.date)}</p>
        </div>
        <StatusPill status={order.status} />
      </div>
      <div className="mt-5 flex items-center gap-3">
        {order.items.map((it) => (
          <div key={it.productId + it.size} className="relative h-20 w-15 overflow-hidden bg-sand">
            <Image src={it.image} alt={it.name} fill sizes="60px" className="object-cover" />
          </div>
        ))}
        <div className="ml-auto text-right">
          <p className="text-xs text-taupe">{order.items.length} {order.items.length === 1 ? "item" : "items"}</p>
          <p className="font-display text-2xl">{formatPrice(order.total)}</p>
        </div>
        <ChevronRight className="size-4 text-taupe transition-transform group-hover:translate-x-1" />
      </div>
    </Link>
  );
}

const STEPS: OrderStatus[] = ["confirmed", "packed", "shipped", "out_for_delivery", "delivered"];

export function OrderTracker({ order }: { order: Order }) {
  if (order.status === "cancelled") return <p className="bg-destructive/5 p-4 text-sm text-destructive">This order was cancelled and refunded to the original payment method.</p>;
  const reached = order.status === "pending" ? -1 : STEPS.indexOf(order.status);
  return (
    <div>
      <div className="relative">
        <div className="absolute top-4 right-4 left-4 h-px bg-ink/10 sm:right-[10%] sm:left-[10%]" />
        <motion.div className="absolute top-4 left-4 h-px bg-olive sm:left-[10%]" initial={{ width: 0 }} animate={{ width: reached <= 0 ? 0 : `calc(${(reached / (STEPS.length - 1)) * 80}% )` }} transition={{ duration: 1.4, ease: [0.22, 1, 0.36, 1], delay: 0.2 }} />
        <ol className="relative grid grid-cols-5">
          {STEPS.map((s, i) => {
            const done = i <= reached;
            return (
              <li key={s} className="flex flex-col items-center text-center">
                <motion.span initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 0.2 + i * 0.12 }} className={cn("flex size-8 items-center justify-center rounded-full border text-xs", done ? "border-olive bg-olive text-ivory" : "border-ink/15 bg-ivory text-taupe")}>
                  {done ? <Check className="size-3.5" /> : i + 1}
                </motion.span>
                <span className={cn("mt-2 text-[10px] leading-tight sm:text-xs", done ? "text-ink" : "text-taupe")}>{STATUS_LABEL[s]}</span>
              </li>
            );
          })}
        </ol>
      </div>
      <ul className="mt-10 space-y-5 border-l border-ink/10 pl-6">
        {[...order.timeline].reverse().map((t) => (
          <li key={t.status} className="relative">
            <span className="absolute top-1 -left-[29px] size-2.5 rounded-full bg-olive ring-4 ring-ivory" />
            <p className="text-sm">{t.note}</p>
            <p className="text-xs text-taupe">{formatDate(t.date, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}</p>
          </li>
        ))}
        {order.timeline.length === 0 && (
          <li className="flex items-center gap-2 text-sm text-taupe">
            <Package className="size-4" /> Waiting for payment confirmation.
          </li>
        )}
      </ul>
    </div>
  );
}

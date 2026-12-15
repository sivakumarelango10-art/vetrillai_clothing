"use client";

import { ArrowLeft, Download, MessageCircle } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { toast } from "sonner";
import { formatDate, formatPrice } from "@/lib/format";
import type { Order } from "@/types";
import { LuxeButton, LuxeLink } from "../shared/luxe-button";
import { OrderTracker, StatusPill } from "./order-ui";

export function OrderDetail({ order }: { order: Order }) {
  return (
    <div className="space-y-10">
      <div>
        <Link href="/account/orders" className="eyebrow inline-flex min-h-11 items-center gap-2 text-[11px] text-ink/70 hover:text-ink">
          <ArrowLeft className="size-3.5" /> All orders
        </Link>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-3xl sm:text-4xl">Order #{order.number}</h2>
            <p className="mt-1 text-sm text-taupe">Placed {formatDate(order.date, { day: "numeric", month: "long", year: "numeric" })} · {order.paymentMethod}</p>
          </div>
          <StatusPill status={order.status} />
        </div>
      </div>

      <section className="border border-ink/10 p-5 sm:p-8">
        <h3 className="eyebrow mb-8">Tracking</h3>
        <OrderTracker order={order} />
      </section>

      <section className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="border border-ink/10 p-5 sm:p-6">
          <h3 className="eyebrow mb-4">Items</h3>
          <ul className="divide-y divide-ink/10">
            {order.items.map((it) => (
              <li key={it.productId + it.size} className="flex gap-4 py-4">
                <div className="relative h-24 w-18 shrink-0 overflow-hidden bg-sand">
                  <Image src={it.image} alt={it.name} fill sizes="72px" className="object-cover" />
                </div>
                <div className="flex-1">
                  <p className="font-display text-lg leading-tight">{it.name}</p>
                  <p className="mt-1 text-xs text-taupe">Size {it.size} · {it.color} · Qty {it.quantity}</p>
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
              <div className="flex justify-between"><dt className="text-taupe">Subtotal</dt><dd>{formatPrice(order.subtotal)}</dd></div>
              {order.discount > 0 && <div className="flex justify-between text-olive"><dt>Discount</dt><dd>−{formatPrice(order.discount)}</dd></div>}
              <div className="flex justify-between"><dt className="text-taupe">Shipping</dt><dd>{order.shipping ? formatPrice(order.shipping) : "Free"}</dd></div>
              <div className="flex justify-between border-t border-ink/10 pt-3 font-display text-2xl"><dt>Total</dt><dd>{formatPrice(order.total)}</dd></div>
            </dl>
          </div>
          <div className="bg-paper p-6">
            <h3 className="eyebrow mb-3">Delivering to</h3>
            <address className="text-sm leading-relaxed not-italic text-ink/80">
              {order.address.fullName}<br />{order.address.line1}<br />{order.address.city}, {order.address.state} {order.address.pincode}
            </address>
          </div>
          <div className="grid gap-3">
            <LuxeButton variant="outline" size="sm" onClick={() => toast("Invoice download will be available once orders are synced from the backend.")}>
              <Download /> Download invoice
            </LuxeButton>
            <LuxeLink href="/contact" size="sm">
              <MessageCircle /> Need help?
            </LuxeLink>
          </div>
        </div>
      </section>
    </div>
  );
}

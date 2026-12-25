import type { Quote } from "./checkout-messages";
import type { CartItem } from "@/types";

export interface Totals {
  itemCount: number;
  subtotal: number;
  savings: number;
  couponDiscount: number;
  shipping: number;
  fees: number;
  total: number;
}

export interface ShippingRules {
  freeShippingThreshold: number;
  shippingFee: number;
}

/** An estimate from the prices on the page, shown until the server's price arrives. */
export function computeTotals(items: CartItem[], rules: ShippingRules): Totals {
  const itemCount = items.reduce((s, i) => s + i.quantity, 0);
  const subtotal = items.reduce((s, i) => s + i.price * i.quantity, 0);
  const savings = items.reduce((s, i) => s + ((i.compareAt ?? i.price) - i.price) * i.quantity, 0);
  const shipping = itemCount === 0 || subtotal >= rules.freeShippingThreshold ? 0 : rules.shippingFee;
  return { itemCount, subtotal, savings, couponDiscount: 0, shipping, fees: 0, total: subtotal + shipping };
}

export function quoteTotals(q: Quote): Totals {
  return {
    itemCount: q.lines.reduce((s, l) => s + l.quantity, 0),
    subtotal: q.subtotal,
    savings: q.lines.reduce((s, l) => s + (l.listPrice - l.unitPrice) * l.quantity, 0),
    couponDiscount: q.discount,
    shipping: q.shipping,
    fees: q.fees,
    total: q.total,
  };
}

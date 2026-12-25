import type { CartItem, Coupon } from "@/types";

export interface Totals {
  itemCount: number;
  subtotal: number;
  savings: number;
  couponDiscount: number;
  shipping: number;
  total: number;
  freeShippingRemaining: number;
}

export interface ShippingRules {
  freeShippingThreshold: number;
  shippingFee: number;
}

export function computeTotals(items: CartItem[], coupon: Coupon | null | undefined, rules: ShippingRules): Totals {
  const { freeShippingThreshold: FREE_SHIPPING_THRESHOLD, shippingFee: SHIPPING_FEE } = rules;
  const itemCount = items.reduce((s, i) => s + i.quantity, 0);
  const subtotal = items.reduce((s, i) => s + i.price * i.quantity, 0);
  const savings = items.reduce((s, i) => s + ((i.compareAt ?? i.price) - i.price) * i.quantity, 0);

  let couponDiscount = 0;
  let freeShip = subtotal >= FREE_SHIPPING_THRESHOLD;
  if (coupon && subtotal >= coupon.minSubtotal) {
    if (coupon.type === "percent") couponDiscount = Math.round((subtotal * coupon.value) / 100);
    if (coupon.type === "flat") couponDiscount = Math.min(coupon.value, subtotal);
    if (coupon.type === "shipping") freeShip = true;
  }
  const shipping = itemCount === 0 || freeShip ? 0 : SHIPPING_FEE;
  return {
    itemCount,
    subtotal,
    savings,
    couponDiscount,
    shipping,
    total: Math.max(0, subtotal - couponDiscount + shipping),
    freeShippingRemaining: Math.max(0, FREE_SHIPPING_THRESHOLD - subtotal),
  };
}

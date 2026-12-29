import { countOf, formatPrice } from "./format";
import type { Basket } from "./schemas";

/* What the database's pricing answers mean, in words. */

export interface QuoteLine {
  productId: string;
  size: string;
  color: string;
  quantity: number;
  name: string;
  slug: string;
  image: string;
  unitPrice: number;
  listPrice: number;
  available: number;
}
export interface Quote {
  ok: true;
  lines: QuoteLine[];
  subtotal: number;
  discount: number;
  shipping: number;
  fees: number;
  total: number;
  coupon: { code: string; description: string; type: "percent" | "flat" | "shipping" } | null;
}
export interface QuoteProblem {
  ok: false;
  error: string;
  reason?: string;
  minSubtotal?: number;
  subtotal?: number;
  problems?: { productId: string; size: string; color: string; available: number; reason: "unavailable" | "quantity" | "stock" }[];
}

export function couponMessage(p: Pick<QuoteProblem, "reason" | "minSubtotal" | "subtotal">): string {
  switch (p.reason) {
    case "expired":
      return "This code has expired.";
    case "minimum":
      return `Add ${formatPrice((p.minSubtotal ?? 0) - (p.subtotal ?? 0))} more to use this code.`;
    case "used_up":
      return "This code has been used up.";
    case "already_used":
      return "You've already used this code.";
    case "first_order":
      return "This code is for first orders only.";
    default:
      return "That code isn't valid.";
  }
}

export function quoteMessage(p: QuoteProblem, names: (key: Pick<Basket[number], "productId">) => string): string {
  switch (p.error) {
    case "items":
      return (p.problems ?? [])
        .map((x) => {
          const what = `${names(x)} (${x.size}${x.color === "Default" ? "" : `, ${x.color}`})`;
          if (x.reason === "quantity") return `${what}: order 1 to 10 pieces.`;
          if (x.reason === "stock" && x.available > 0) return `${what}: only ${countOf(x.available, "piece")} available. Please lower the quantity.`;
          return `${what} is out of stock. Please remove it from your bag.`;
        })
        .join(" ");
    case "coupon":
      return couponMessage(p);
    case "cod_disabled":
      return "Cash on delivery isn't available right now.";
    case "price_changed":
      return "A price changed while you were checking out. Please review the new total and try again.";
    case "too_many_pending":
      return "You have several unfinished orders. Pay for or cancel one of them in your account first.";
    case "account":
      return "This account can't place orders. Please contact us.";
    case "empty":
      return "Your bag is empty.";
    default:
      return "The store isn't ready to take orders yet. Please try again later.";
  }
}

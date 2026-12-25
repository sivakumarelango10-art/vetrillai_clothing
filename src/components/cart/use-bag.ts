"use client";

import { useEffect, useMemo, useState } from "react";
import { availableFor, effectivePrice } from "@/cms/catalog";
import { useCatalog, useSettings } from "@/cms/client/site-context";
import type { Quote } from "@/lib/checkout-messages";
import { computeTotals, quoteTotals, type Totals } from "@/lib/pricing";
import { quoteAction } from "@/server/actions/shop";
import { useCart } from "@/stores/cart";
import { useSession } from "@/stores/ui";
import type { CartItem } from "@/types";

export interface BagItem extends CartItem {
  /** Pieces that can be bought now; 0 when sold out or no longer sold. */
  available: number;
}

/** The bag with today's names, prices and stock instead of the ones saved when it was filled. */
export function useBag(): BagItem[] {
  const items = useCart((s) => s.items);
  const { products } = useCatalog();
  return useMemo(() => {
    const byId = new Map(products.map((p) => [p.id, p]));
    return items.map((i) => {
      const p = byId.get(i.productId);
      if (!p) return { ...i, available: 0 };
      const price = effectivePrice(p);
      return { ...i, slug: p.slug, name: p.name, image: p.images[0]?.src ?? i.image, price, compareAt: price < p.price ? p.price : undefined, available: availableFor(p, i.size, i.color) };
    });
  }, [items, products]);
}

export const basketOf = (items: CartItem[]) => items.map(({ productId, size, color, quantity }) => ({ productId, size, color, quantity }));

export interface BagQuote {
  totals: Totals;
  /** The server's answer for exactly this bag, or null while waiting or when something is wrong. */
  quote: Quote | null;
  problem: string;
  loading: boolean;
}

/** Asks the server for the real price of the bag whenever anything that affects it changes. */
export function useQuote(items: BagItem[], delivery: "standard" | "priority" = "standard", payment: "razorpay" | "cod" = "razorpay"): BagQuote {
  const rules = useSettings().commerce;
  const coupon = useCart((s) => s.coupon?.code ?? "");
  const userId = useSession((s) => s.userId);
  const request = JSON.stringify({ items: basketOf(items), coupon, delivery, payment });
  // Asked again when a price or stock number on the page changes, or someone signs in.
  const key = `${request}|${userId}|${items.map((i) => `${i.price}:${i.available}`).join()}`;
  const [answer, setAnswer] = useState<{ key: string; quote: Quote | null; problem: string }>({ key: "", quote: null, problem: "" });

  useEffect(() => {
    const input = JSON.parse(request) as Parameters<typeof quoteAction>[0];
    if (!input.items.length) return;
    let live = true;
    const timer = setTimeout(async () => {
      const r = await quoteAction(input).catch(() => ({ ok: false as const, error: "We couldn't reach the store. Check your connection and try again." }));
      if (!live) return;
      if (r.ok && r.data.couponProblem) {
        useCart.getState().removeCoupon(`${input.coupon}: ${r.data.problem}`);
        return;
      }
      setAnswer(r.ok ? { key, quote: r.data.quote, problem: r.data.problem } : { key, quote: null, problem: r.error });
    }, 250);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [key, request]);

  const current = answer.key === key;
  const quote = current ? answer.quote : null;
  return { totals: quote ? quoteTotals(quote) : computeTotals(items, rules), quote, problem: current ? answer.problem : "", loading: items.length > 0 && !current };
}

"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { availableFor } from "@/cms/catalog";
import { MAX_PER_ITEM, orderable } from "@/lib/quantity";
import type { CartItem, Product, Size } from "@/types";

/*
 * What the visitor wants to buy. Prices here are only for display until the server
 * has answered: totals, discounts and stock always come from the database.
 */
interface CartState {
  items: CartItem[];
  coupon: { code: string; description: string } | null;
  /** Why a code was taken off the bag. */
  couponNote: string;
  /** Returns how many pieces were added (0 when no more are available). */
  addItem: (product: Product, opts: { size: Size; color?: string; quantity?: number }) => number;
  removeItem: (key: string) => void;
  /** Keeps the number between 1 and what is available. */
  updateQuantity: (key: string, quantity: number, available?: number) => void;
  clear: () => void;
  /** Puts removed lines back (undo), unless the piece was added again meanwhile. */
  restore: (removed: CartItem[]) => void;
  applyCoupon: (coupon: { code: string; description: string }) => void;
  removeCoupon: (note?: string) => void;
}

export const lineKey = (productId: string, size: string, color: string) => `${productId}__${size}__${color}`;

export const useCart = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],
      coupon: null,
      couponNote: "",
      addItem: (product, { size, color, quantity = 1 }) => {
        const colorName = color || product.colors[0]?.name || "Default";
        const key = lineKey(product.id, size, colorName);
        const existing = get().items.find((i) => i.key === key);
        const max = orderable(availableFor(product, size, colorName));
        const total = Math.min(max, (existing?.quantity ?? 0) + Math.max(1, Math.trunc(quantity) || 1));
        const added = total - (existing?.quantity ?? 0);
        if (added <= 0) return 0;
        const item: CartItem = {
          key,
          productId: product.id,
          slug: product.slug,
          name: product.name,
          image: product.images[0].src,
          price: product.salePrice ?? product.price,
          compareAt: product.salePrice ? product.price : undefined,
          size,
          color: colorName,
          quantity: total,
        };
        set({ items: existing ? get().items.map((i) => (i.key === key ? item : i)) : [...get().items, item] });
        return added;
      },
      removeItem: (key) => set({ items: get().items.filter((i) => i.key !== key) }),
      updateQuantity: (key, quantity, available = MAX_PER_ITEM) => set({ items: get().items.map((i) => (i.key === key ? { ...i, quantity: Math.max(1, Math.min(orderable(available), Math.trunc(quantity) || 1)) } : i)) }),
      clear: () => set({ items: [], coupon: null, couponNote: "" }),
      restore: (removed) => set({ items: [...get().items, ...removed.filter((r) => !get().items.some((i) => i.key === r.key))] }),
      applyCoupon: (coupon) => set({ coupon, couponNote: "" }),
      removeCoupon: (couponNote = "") => set({ coupon: null, couponNote }),
    }),
    {
      name: "vetrillai-cart",
      skipHydration: true,
      version: 2,
      partialize: ({ items, coupon }) => ({ items, coupon }),
      migrate: (old) => {
        const saved = old as Partial<CartState> | null;
        return { items: saved?.items ?? [], coupon: saved?.coupon ? { code: saved.coupon.code, description: saved.coupon.description } : null } as CartState;
      },
    },
  ),
);

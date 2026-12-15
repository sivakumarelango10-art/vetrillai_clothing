"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { CartItem, Coupon, Product, Size } from "@/types";

interface CartState {
  items: CartItem[];
  coupon: Coupon | null;
  addItem: (product: Product, opts: { size: Size; color?: string; quantity?: number }) => void;
  removeItem: (key: string) => void;
  updateQuantity: (key: string, quantity: number) => void;
  clear: () => void;
  applyCoupon: (coupon: Coupon) => void;
  removeCoupon: () => void;
}

export const lineKey = (productId: string, size: Size, color: string) => `${productId}__${size}__${color}`;

export const useCart = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],
      coupon: null,
      addItem: (product, { size, color, quantity = 1 }) => {
        const colorName = color ?? product.colors[0]?.name ?? "Default";
        const key = lineKey(product.id, size, colorName);
        const max = Math.max(1, Math.min(10, product.stock || 10));
        const existing = get().items.find((i) => i.key === key);
        if (existing) {
          set({ items: get().items.map((i) => (i.key === key ? { ...i, quantity: Math.min(max, i.quantity + quantity) } : i)) });
          return;
        }
        set({
          items: [
            ...get().items,
            {
              key,
              productId: product.id,
              slug: product.slug,
              name: product.name,
              image: product.images[0].src,
              price: product.salePrice ?? product.price,
              compareAt: product.salePrice ? product.price : undefined,
              size,
              color: colorName,
              quantity: Math.min(max, quantity),
              maxQuantity: max,
            },
          ],
        });
      },
      removeItem: (key) => set({ items: get().items.filter((i) => i.key !== key) }),
      updateQuantity: (key, quantity) =>
        set({
          items: get()
            .items.map((i) => (i.key === key ? { ...i, quantity: Math.max(0, Math.min(i.maxQuantity, quantity)) } : i))
            .filter((i) => i.quantity > 0),
        }),
      clear: () => set({ items: [], coupon: null }),
      applyCoupon: (coupon) => set({ coupon }),
      removeCoupon: () => set({ coupon: null }),
    }),
    { name: "vetrillai-cart", storage: createJSONStorage(() => localStorage), skipHydration: true, version: 1 },
  ),
);

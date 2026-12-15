"use client";

import { create } from "zustand";
import { coupons as seedCoupons } from "@/data/content";
import { orders as seedOrders } from "@/data/admin";
import { products as seedProducts } from "@/data/products";
import type { Coupon, Order, OrderStatus, Product } from "@/types";

/*
 * Admin store — in-memory only. Every mutation here maps to a future
 * authenticated server action / Supabase RPC guarded by an admin role.
 */

interface AdminState {
  products: Product[];
  orders: Order[];
  coupons: Coupon[];
  upsertProduct: (p: Product) => void;
  deleteProduct: (id: string) => void;
  setStock: (id: string, stock: number) => void;
  setOrderStatus: (id: string, status: OrderStatus) => void;
  upsertCoupon: (c: Coupon) => void;
  toggleCoupon: (code: string) => void;
  deleteCoupon: (code: string) => void;
}

const stockStatusFor = (stock: number) => (stock <= 0 ? "out_of_stock" : stock < 10 ? "low_stock" : "in_stock") as Product["stockStatus"];

export const useAdmin = create<AdminState>()((set, get) => ({
  products: seedProducts,
  orders: seedOrders,
  coupons: seedCoupons,
  upsertProduct: (p) => {
    const exists = get().products.some((x) => x.id === p.id);
    const next = { ...p, stockStatus: stockStatusFor(p.stock) };
    set({ products: exists ? get().products.map((x) => (x.id === p.id ? next : x)) : [next, ...get().products] });
  },
  deleteProduct: (id) => set({ products: get().products.filter((p) => p.id !== id) }),
  setStock: (id, stock) =>
    set({ products: get().products.map((p) => (p.id === id ? { ...p, stock: Math.max(0, stock), stockStatus: stockStatusFor(stock) } : p)) }),
  setOrderStatus: (id, status) => set({ orders: get().orders.map((o) => (o.id === id ? { ...o, status } : o)) }),
  upsertCoupon: (c) => {
    const exists = get().coupons.some((x) => x.code === c.code);
    set({ coupons: exists ? get().coupons.map((x) => (x.code === c.code ? c : x)) : [c, ...get().coupons] });
  },
  toggleCoupon: (code) => set({ coupons: get().coupons.map((c) => (c.code === code ? { ...c, active: !c.active } : c)) }),
  deleteCoupon: (code) => set({ coupons: get().coupons.filter((c) => c.code !== code) }),
}));

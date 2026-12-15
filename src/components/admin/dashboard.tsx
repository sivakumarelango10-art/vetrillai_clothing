"use client";

import { AlertTriangle, IndianRupee, Package, ShoppingCart, Users } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { categories } from "@/data/products";
import { revenueByMonth, trafficSources } from "@/data/admin";
import { formatDate, formatPrice } from "@/lib/format";
import { useAdmin } from "@/stores/admin";
import { customers } from "@/data/admin";
import { StatusPill } from "../account/order-ui";
import { AdminPageHeader, BarList, Donut, Panel, RevenueChart, StatCard } from "./admin-ui";

const CAT_COLORS = ["#3b4426", "#a4643f", "#c8b595", "#8c8173"];

export function AdminDashboard() {
  const products = useAdmin((s) => s.products);
  const orders = useAdmin((s) => s.orders);
  const revenue = revenueByMonth.reduce((s, m) => s + m.revenue, 0);
  const lowStock = products.filter((p) => p.stock < 10).sort((a, b) => a.stock - b.stock);
  const top = [...products].sort((a, b) => b.popularity - a.popularity).slice(0, 5);
  const byCat = categories.map((c, i) => ({ label: c.name, value: products.filter((p) => p.category === c.slug).reduce((s, p) => s + p.popularity, 0), color: CAT_COLORS[i] }));

  return (
    <div>
      <AdminPageHeader title="Good morning" description={`Here's how Vetrillai is doing · ${formatDate("2026-12-15", { weekday: "long", day: "numeric", month: "long" })}`} />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard i={0} label="Revenue (6 mo)" value={revenue} delta={12.4} money icon={IndianRupee} />
        <StatCard i={1} label="Total orders" value={revenueByMonth.reduce((s, m) => s + m.orders, 0)} delta={8.1} icon={ShoppingCart} />
        <StatCard i={2} label="Products" value={products.length} delta={20} icon={Package} />
        <StatCard i={3} label="Customers" value={customers.length * 112} delta={-2.3} icon={Users} />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <Panel title="Revenue & orders" className="xl:col-span-2" action={<Link href="/admin/analytics" className="inline-flex min-h-10 items-center text-xs text-olive underline-offset-4 hover:underline">Full analytics</Link>}>
          <RevenueChart data={revenueByMonth} />
        </Panel>
        <Panel title="Sales by category">
          <Donut data={byCat} size={160} />
        </Panel>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <Panel title="Recent orders" className="xl:col-span-2" action={<Link href="/admin/orders" className="inline-flex min-h-10 items-center text-xs text-olive underline-offset-4 hover:underline">View all</Link>}>
          <div className="-mx-5 overflow-x-auto overscroll-x-contain sm:-mx-6">
            <table className="w-full min-w-[560px] text-sm">
              <thead>
                <tr className="border-b border-ink/8 text-left text-xs text-taupe">
                  <th className="px-5 py-2 font-normal sm:px-6">Order</th>
                  <th className="py-2 font-normal">Customer</th>
                  <th className="py-2 font-normal">Date</th>
                  <th className="py-2 font-normal">Status</th>
                  <th className="px-5 py-2 text-right font-normal sm:px-6">Total</th>
                </tr>
              </thead>
              <tbody>
                {orders.slice(0, 6).map((o) => (
                  <tr key={o.id} className="border-b border-ink/5 transition-colors hover:bg-sand/50">
                    <td className="px-5 py-3 font-medium sm:px-6">#{o.number}</td>
                    <td className="py-3">{o.customerName}</td>
                    <td className="py-3 text-taupe">{formatDate(o.date, { day: "numeric", month: "short" })}</td>
                    <td className="py-3"><StatusPill status={o.status} /></td>
                    <td className="px-5 py-3 text-right tabular-nums sm:px-6">{formatPrice(o.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
        <Panel title="Traffic sources">
          <BarList data={trafficSources.map((t) => ({ label: t.source, value: t.share }))} />
        </Panel>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Panel title="Top products">
          <ul className="space-y-3">
            {top.map((p, i) => (
              <li key={p.id} className="flex items-center gap-3">
                <span className="w-4 text-xs text-taupe">{i + 1}</span>
                <div className="relative size-11 shrink-0 overflow-hidden rounded-md bg-sand">
                  <Image src={p.images[0].src} alt="" fill sizes="44px" className="object-cover" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm">{p.name}</p>
                  <p className="text-xs text-taupe">{p.reviewCount} reviews · ★ {p.rating}</p>
                </div>
                <span className="text-sm tabular-nums">{formatPrice(p.salePrice ?? p.price)}</span>
              </li>
            ))}
          </ul>
        </Panel>
        <Panel title="Low stock alerts" action={<Link href="/admin/inventory" className="inline-flex min-h-10 items-center text-xs text-olive underline-offset-4 hover:underline">Manage</Link>}>
          {lowStock.length === 0 ? (
            <p className="text-sm text-taupe">Everything is well stocked.</p>
          ) : (
            <ul className="space-y-3">
              {lowStock.map((p) => (
                <li key={p.id} className="flex items-center gap-3 rounded-lg bg-sand/50 p-3">
                  <AlertTriangle className={p.stock === 0 ? "size-4 text-destructive" : "size-4 text-clay"} />
                  <span className="flex-1 truncate text-sm">{p.name}</span>
                  <span className="text-xs text-taupe">{p.stock === 0 ? "Sold out" : `${p.stock} left`}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
}

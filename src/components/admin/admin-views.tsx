"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { AnimatePresence, motion } from "motion/react";
import { Eye, Minus, Plus, Search, Trash2, X } from "lucide-react";
import Image from "next/image";
import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { customers, revenueByMonth, trafficSources } from "@/data/admin";
import { categories as seedCategories } from "@/data/products";
import { formatDate, formatPrice } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useAdmin } from "@/stores/admin";
import type { Coupon, Customer, Order, OrderStatus } from "@/types";
import { STATUS_LABEL, StatusPill } from "../account/order-ui";
import { AdminButton, AdminPageHeader, BarList, Donut, Panel, RevenueChart, StatCard, inputCls } from "./admin-ui";
import { BarChart3, IndianRupee, Percent, ShoppingBag } from "lucide-react";

/* ============================== Orders ============================== */
const ALL_STATUSES: OrderStatus[] = ["pending", "confirmed", "packed", "shipped", "out_for_delivery", "delivered", "cancelled"];

export function OrdersAdmin() {
  const orders = useAdmin((s) => s.orders);
  const setStatus = useAdmin((s) => s.setOrderStatus);
  const [q, setQ] = useState("");
  const [status, setStatusFilter] = useState<OrderStatus | "all">("all");
  const [view, setView] = useState<Order | null>(null);
  const list = orders.filter((o) => (status === "all" || o.status === status) && `${o.number} ${o.customerName} ${o.customerEmail}`.toLowerCase().includes(q.toLowerCase()));
  const live = view ? orders.find((o) => o.id === view.id) ?? view : null;

  return (
    <div>
      <AdminPageHeader title="Orders" description={`${orders.length} orders · ${orders.filter((o) => o.status === "pending").length} awaiting payment`} />
      <div className="no-scrollbar mb-4 flex gap-2 overflow-x-auto">
        {(["all", ...ALL_STATUSES] as const).map((s) => (
          <button key={s} onClick={() => setStatusFilter(s)} className={cn("shrink-0 rounded-full border px-4 py-1.5 text-xs transition-colors", status === s ? "border-ink bg-ink text-ivory" : "border-ink/15 bg-ivory hover:border-ink/40")}>
            {s === "all" ? "All" : STATUS_LABEL[s]} <span className="ml-1 opacity-60">{s === "all" ? orders.length : orders.filter((o) => o.status === s).length}</span>
          </button>
        ))}
      </div>
      <Panel>
        <label className="relative mb-5 block">
          <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-taupe" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by order number, name or email" className={cn(inputCls, "pl-9")} aria-label="Search orders" />
        </label>
        <div className="-mx-5 overflow-x-auto sm:-mx-6">
          <table className="w-full min-w-[820px] text-sm">
            <thead>
              <tr className="border-b border-ink/8 text-left text-xs text-taupe">
                <th className="px-5 py-3 font-normal sm:px-6">Order</th>
                <th className="py-3 font-normal">Customer</th>
                <th className="py-3 font-normal">Date</th>
                <th className="py-3 font-normal">Payment</th>
                <th className="py-3 font-normal">Fulfilment</th>
                <th className="py-3 text-right font-normal">Total</th>
                <th className="px-5 py-3 sm:px-6" />
              </tr>
            </thead>
            <tbody>
              {list.map((o) => (
                <tr key={o.id} className="border-b border-ink/5 hover:bg-sand/40">
                  <td className="px-5 py-3 font-medium sm:px-6">#{o.number}</td>
                  <td className="py-3">
                    <p>{o.customerName}</p>
                    <p className="text-xs text-taupe">{o.customerEmail}</p>
                  </td>
                  <td className="py-3 text-taupe">{formatDate(o.date, { day: "numeric", month: "short" })}</td>
                  <td className="py-3">
                    <span className={cn("rounded-full px-2.5 py-1 text-[11px] capitalize", o.paymentStatus === "paid" ? "bg-olive/10 text-olive" : o.paymentStatus === "refunded" ? "bg-ink/5 text-taupe" : "bg-clay/15 text-clay")}>{o.paymentStatus}</span>
                    <p className="mt-1 text-xs text-taupe">{o.paymentMethod}</p>
                  </td>
                  <td className="py-3">
                    <select value={o.status} onChange={(e) => { setStatus(o.id, e.target.value as OrderStatus); toast.success(`#${o.number} marked ${STATUS_LABEL[e.target.value as OrderStatus].toLowerCase()}`); }} className="h-8 rounded-md border border-ink/15 bg-ivory px-2 text-xs" aria-label={`Status for order ${o.number}`}>
                      {ALL_STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
                    </select>
                  </td>
                  <td className="py-3 text-right tabular-nums">{formatPrice(o.total)}</td>
                  <td className="px-5 py-3 text-right sm:px-6">
                    <button onClick={() => setView(o)} className="inline-flex size-8 items-center justify-center rounded-md hover:bg-ink/5" aria-label={`View order ${o.number}`}>
                      <Eye className="size-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!list.length && <p className="py-12 text-center text-sm text-taupe">No orders found.</p>}
        </div>
      </Panel>

      <AnimatePresence>
        {live && (
          <>
            <motion.div className="fixed inset-0 z-50 bg-ink/40" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setView(null)} />
            <motion.aside role="dialog" aria-modal="true" aria-label={`Order ${live.number}`} className="fixed inset-y-0 right-0 z-50 w-full max-w-md overflow-y-auto bg-ivory p-6 shadow-2xl" initial={{ x: "100%" }} animate={{ x: 0 }} exit={{ x: "100%" }} transition={{ duration: 0.5, ease: [0.76, 0, 0.24, 1] }}>
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs text-taupe">Order</p>
                  <h2 className="font-display text-3xl">#{live.number}</h2>
                </div>
                <button onClick={() => setView(null)} aria-label="Close" className="inline-flex size-9 items-center justify-center rounded-md hover:bg-ink/5"><X className="size-4" /></button>
              </div>
              <div className="mt-3"><StatusPill status={live.status} /></div>
              <div className="mt-6 space-y-3">
                {live.items.map((it) => (
                  <div key={it.productId + it.size} className="flex items-center gap-3">
                    <div className="relative h-16 w-12 overflow-hidden rounded bg-sand"><Image src={it.image} alt="" fill sizes="48px" className="object-cover" /></div>
                    <div className="flex-1 text-sm">
                      <p>{it.name}</p>
                      <p className="text-xs text-taupe">{it.size} · {it.color} · ×{it.quantity}</p>
                    </div>
                    <p className="text-sm">{formatPrice(it.price * it.quantity)}</p>
                  </div>
                ))}
              </div>
              <dl className="mt-6 space-y-1.5 border-t border-ink/10 pt-4 text-sm">
                <div className="flex justify-between"><dt className="text-taupe">Subtotal</dt><dd>{formatPrice(live.subtotal)}</dd></div>
                <div className="flex justify-between"><dt className="text-taupe">Discount</dt><dd>−{formatPrice(live.discount)}</dd></div>
                <div className="flex justify-between"><dt className="text-taupe">Shipping</dt><dd>{formatPrice(live.shipping)}</dd></div>
                <div className="flex justify-between font-medium"><dt>Total</dt><dd>{formatPrice(live.total)}</dd></div>
              </dl>
              <div className="mt-6 rounded-lg bg-sand/60 p-4 text-sm">
                <p className="mb-1 text-xs text-taupe">Ship to</p>
                <p>{live.address.fullName}</p>
                <p className="text-ink/70">{live.address.line1}, {live.address.city} {live.address.pincode}</p>
                <p className="mt-2 text-xs text-taupe">{live.customerEmail}</p>
              </div>
              <div className="mt-6 grid grid-cols-2 gap-2">
                <AdminButton variant="outline" onClick={() => toast("Packing slip generation needs the backend")}>Packing slip</AdminButton>
                <AdminButton onClick={() => { setStatus(live.id, "shipped"); toast.success("Marked as shipped"); }}>Mark shipped</AdminButton>
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ============================ Customers ============================= */
export function CustomersAdmin() {
  const [q, setQ] = useState("");
  const [sel, setSel] = useState<Customer | null>(null);
  const orders = useAdmin((s) => s.orders);
  const list = customers.filter((c) => `${c.name} ${c.email} ${c.city}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <div>
      <AdminPageHeader title="Customers" description={`${customers.length} customers · ${customers.filter((c) => c.status === "active").length} active`} actions={<AdminButton variant="outline" onClick={() => toast("CSV export will be generated server-side")}>Export CSV</AdminButton>} />
      <Panel>
        <label className="relative mb-5 block">
          <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-taupe" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search customers" className={cn(inputCls, "pl-9")} aria-label="Search customers" />
        </label>
        <div className="-mx-5 overflow-x-auto sm:-mx-6">
          <table className="w-full min-w-[680px] text-sm">
            <thead>
              <tr className="border-b border-ink/8 text-left text-xs text-taupe">
                <th className="px-5 py-3 font-normal sm:px-6">Customer</th>
                <th className="py-3 font-normal">City</th>
                <th className="py-3 font-normal">Orders</th>
                <th className="py-3 font-normal">Spent</th>
                <th className="py-3 font-normal">Status</th>
                <th className="px-5 py-3 sm:px-6" />
              </tr>
            </thead>
            <tbody>
              {list.map((c) => (
                <tr key={c.id} className="border-b border-ink/5 hover:bg-sand/40">
                  <td className="px-5 py-3 sm:px-6">
                    <div className="flex items-center gap-3">
                      <span className="flex size-9 items-center justify-center rounded-full bg-beige/40 text-xs">{c.name.split(" ").map((n) => n[0]).join("")}</span>
                      <div>
                        <p>{c.name}</p>
                        <p className="text-xs text-taupe">{c.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 text-taupe">{c.city}</td>
                  <td className="py-3 tabular-nums">{c.orders}</td>
                  <td className="py-3 tabular-nums">{formatPrice(c.totalSpent)}</td>
                  <td className="py-3"><span className={cn("rounded-full px-2.5 py-1 text-[11px] capitalize", c.status === "active" ? "bg-olive/10 text-olive" : "bg-ink/5 text-taupe")}>{c.status}</span></td>
                  <td className="px-5 py-3 text-right sm:px-6">
                    <button onClick={() => setSel(c)} className="inline-flex size-8 items-center justify-center rounded-md hover:bg-ink/5" aria-label={`View ${c.name}`}><Eye className="size-4" /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
      <Dialog open={!!sel} onOpenChange={(o) => !o && setSel(null)}>
        <DialogContent className="max-w-[calc(100%-2rem)] bg-ivory p-6 sm:max-w-md">
          {sel && (
            <>
              <DialogHeader>
                <DialogTitle className="font-display text-3xl font-normal">{sel.name}</DialogTitle>
                <DialogDescription>Customer since {formatDate(sel.joinedAt, { month: "long", year: "numeric" })}</DialogDescription>
              </DialogHeader>
              <dl className="grid grid-cols-2 gap-4 text-sm">
                <div><dt className="text-xs text-taupe">Email</dt><dd className="truncate">{sel.email}</dd></div>
                <div><dt className="text-xs text-taupe">Phone</dt><dd>{sel.phone}</dd></div>
                <div><dt className="text-xs text-taupe">Orders</dt><dd>{sel.orders}</dd></div>
                <div><dt className="text-xs text-taupe">Lifetime value</dt><dd>{formatPrice(sel.totalSpent)}</dd></div>
              </dl>
              <div>
                <p className="mb-2 text-xs text-taupe">Recent orders</p>
                <ul className="space-y-2 text-sm">
                  {orders.filter((o) => o.customerId === sel.id).slice(0, 3).map((o) => (
                    <li key={o.id} className="flex items-center justify-between rounded-md bg-sand/50 px-3 py-2"><span>#{o.number}</span><StatusPill status={o.status} /></li>
                  ))}
                </ul>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

/* ============================ Categories ============================ */
export function CategoriesAdmin() {
  const products = useAdmin((s) => s.products);
  const [cats, setCats] = useState(seedCategories.map((c) => ({ ...c, visible: true })));
  const [name, setName] = useState("");
  const add = (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 3) return toast.error("Category name is too short");
    setCats((c) => [...c, { slug: name.toLowerCase().replace(/\s+/g, "-") as never, name: name.trim(), tagline: "New category", image: "/assets/logo/vetrillai-logo-1200.webp", visible: true }]);
    setName("");
    toast.success("Category added");
  };
  return (
    <div>
      <AdminPageHeader title="Categories" description="Organise how customers browse the catalogue" />
      <div className="grid gap-6 xl:grid-cols-3">
        <div className="grid gap-4 sm:grid-cols-2 xl:col-span-2">
          <AnimatePresence>
            {cats.map((c) => (
              <motion.div key={c.slug} layout initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }} className={cn("flex gap-4 rounded-xl border border-ink/8 bg-ivory p-4 transition-opacity", !c.visible && "opacity-50")}>
                <div className="relative h-24 w-18 shrink-0 overflow-hidden rounded-md bg-sand"><Image src={c.image} alt="" fill sizes="72px" className="object-cover" /></div>
                <div className="flex min-w-0 flex-1 flex-col">
                  <p className="font-display text-xl">{c.name}</p>
                  <p className="truncate text-xs text-taupe">{c.tagline}</p>
                  <p className="mt-1 text-xs">{products.filter((p) => p.category === c.slug).length} products</p>
                  <div className="mt-auto flex gap-3 pt-2 text-xs">
                    <button onClick={() => setCats((x) => x.map((k) => (k.slug === c.slug ? { ...k, visible: !k.visible } : k)))} className="text-olive hover:underline">{c.visible ? "Hide" : "Show"}</button>
                    <button onClick={() => { setCats((x) => x.filter((k) => k.slug !== c.slug)); toast("Category removed"); }} className="text-destructive hover:underline">Delete</button>
                  </div>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
        <Panel title="New category">
          <form onSubmit={add} className="space-y-3">
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Sarees" className={inputCls} aria-label="Category name" />
            <AdminButton type="submit" className="w-full"><Plus /> Add category</AdminButton>
          </form>
        </Panel>
      </div>
    </div>
  );
}

/* ============================ Inventory ============================= */
export function InventoryAdmin() {
  const products = useAdmin((s) => s.products);
  const setStock = useAdmin((s) => s.setStock);
  const [filter, setFilter] = useState<"all" | "low" | "out">("all");
  const list = products.filter((p) => (filter === "all" ? true : filter === "low" ? p.stock > 0 && p.stock < 10 : p.stock === 0));
  const units = products.reduce((s, p) => s + p.stock, 0);
  const value = products.reduce((s, p) => s + p.stock * (p.salePrice ?? p.price), 0);
  return (
    <div>
      <AdminPageHeader title="Inventory" description="Adjust stock levels per product" />
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <StatCard label="Units in stock" value={units} delta={4.2} icon={ShoppingBag} />
        <StatCard i={1} label="Stock value" value={value} delta={6.8} money icon={IndianRupee} />
        <StatCard i={2} label="Low / out of stock" value={products.filter((p) => p.stock < 10).length} delta={-12} icon={Percent} />
      </div>
      <div className="mb-4 flex gap-2">
        {(["all", "low", "out"] as const).map((f) => (
          <button key={f} onClick={() => setFilter(f)} className={cn("rounded-full border px-4 py-1.5 text-xs", filter === f ? "border-ink bg-ink text-ivory" : "border-ink/15 bg-ivory")}>
            {f === "all" ? "All" : f === "low" ? "Low stock" : "Out of stock"}
          </button>
        ))}
      </div>
      <Panel>
        <ul className="divide-y divide-ink/5">
          {list.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center gap-4 py-3">
              <div className="relative h-14 w-11 shrink-0 overflow-hidden rounded bg-sand"><Image src={p.images[0].src} alt="" fill sizes="44px" className="object-cover" /></div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm">{p.name}</p>
                <div className="mt-1.5 h-1.5 w-full max-w-48 overflow-hidden rounded-full bg-ink/6">
                  <motion.div className={cn("h-full rounded-full", p.stock === 0 ? "bg-destructive" : p.stock < 10 ? "bg-clay" : "bg-olive")} animate={{ width: `${Math.min(100, (p.stock / 30) * 100)}%` }} transition={{ duration: 0.6 }} />
                </div>
              </div>
              <div className="flex items-center rounded-md border border-ink/15 bg-ivory">
                <button onClick={() => setStock(p.id, p.stock - 1)} className="inline-flex size-9 items-center justify-center hover:bg-ink/5" aria-label={`Decrease stock for ${p.name}`}><Minus className="size-3.5" /></button>
                <input type="number" value={p.stock} onChange={(e) => setStock(p.id, Number(e.target.value))} className="h-9 w-14 border-x border-ink/10 bg-transparent text-center text-sm tabular-nums outline-none" aria-label={`Stock for ${p.name}`} />
                <button onClick={() => setStock(p.id, p.stock + 1)} className="inline-flex size-9 items-center justify-center hover:bg-ink/5" aria-label={`Increase stock for ${p.name}`}><Plus className="size-3.5" /></button>
              </div>
              <button onClick={() => { setStock(p.id, p.stock + 20); toast.success(`Restocked ${p.name} (+20)`); }} className="text-xs text-olive hover:underline">Restock +20</button>
            </li>
          ))}
        </ul>
        {!list.length && <p className="py-10 text-center text-sm text-taupe">Nothing here — nice work.</p>}
      </Panel>
    </div>
  );
}

/* ============================== Coupons ============================= */
const couponSchema = z.object({
  code: z.string().min(4, "At least 4 characters").regex(/^[A-Z0-9]+$/, "Uppercase letters and numbers"),
  description: z.string().min(3, "Required"),
  type: z.enum(["percent", "flat", "shipping"]),
  value: z.coerce.number<number>().min(0),
  minSubtotal: z.coerce.number<number>().min(0),
  expiresAt: z.string().min(8, "Pick a date"),
});

export function CouponsAdmin() {
  const coupons = useAdmin((s) => s.coupons);
  const upsert = useAdmin((s) => s.upsertCoupon);
  const toggle = useAdmin((s) => s.toggleCoupon);
  const del = useAdmin((s) => s.deleteCoupon);
  const [open, setOpen] = useState(false);
  const { register, handleSubmit, formState, reset } = useForm<z.infer<typeof couponSchema>>({ resolver: zodResolver(couponSchema), defaultValues: { type: "percent", value: 10, minSubtotal: 0, expiresAt: "2027-03-31" } });
  const save = (v: z.infer<typeof couponSchema>) => {
    upsert({ ...v, active: true, usageCount: 0 } as Coupon);
    toast.success(`Coupon ${v.code} created`);
    reset();
    setOpen(false);
  };
  return (
    <div>
      <AdminPageHeader title="Coupons" description="Discount codes customers can apply at checkout" actions={<AdminButton onClick={() => setOpen(true)}><Plus /> New coupon</AdminButton>} />
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <AnimatePresence>
          {coupons.map((c) => (
            <motion.div key={c.code} layout initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.9 }} className={cn("relative overflow-hidden rounded-xl border border-dashed bg-ivory p-5", c.active ? "border-olive/40" : "border-ink/15 opacity-60")}>
              <div className="flex items-start justify-between">
                <div>
                  <p className="font-mono text-lg tracking-wider">{c.code}</p>
                  <p className="text-sm text-taupe">{c.description}</p>
                </div>
                <button role="switch" aria-checked={c.active} aria-label={`Toggle ${c.code}`} onClick={() => toggle(c.code)} className={cn("relative h-6 w-11 shrink-0 rounded-full transition-colors", c.active ? "bg-olive" : "bg-ink/15")}>
                  <motion.span layout className={cn("absolute top-1 size-4 rounded-full bg-ivory shadow", c.active ? "right-1" : "left-1")} />
                </button>
              </div>
              <div className="mt-5 flex items-end justify-between text-xs text-taupe">
                <div>
                  <p>{c.usageCount} uses · min {formatPrice(c.minSubtotal)}</p>
                  <p>Expires {formatDate(c.expiresAt)}</p>
                </div>
                <button onClick={() => { del(c.code); toast("Coupon deleted"); }} className="inline-flex size-8 items-center justify-center rounded-md text-destructive hover:bg-destructive/10" aria-label={`Delete ${c.code}`}><Trash2 className="size-4" /></button>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-[calc(100%-2rem)] bg-ivory p-6 sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display text-2xl font-normal">New coupon</DialogTitle>
            <DialogDescription>Codes are validated client-side in this demo; move validation server-side before launch.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit(save)} className="grid gap-3" noValidate>
            <input placeholder="CODE" className={cn(inputCls, "uppercase")} {...register("code", { setValueAs: (v: string) => v.toUpperCase() })} aria-label="Code" />
            {formState.errors.code && <p className="text-xs text-destructive">{formState.errors.code.message}</p>}
            <input placeholder="Description" className={inputCls} {...register("description")} aria-label="Description" />
            <div className="grid grid-cols-2 gap-3">
              <select className={inputCls} {...register("type")} aria-label="Type"><option value="percent">% off</option><option value="flat">₹ off</option><option value="shipping">Free shipping</option></select>
              <input type="number" placeholder="Value" className={inputCls} {...register("value")} aria-label="Value" />
              <input type="number" placeholder="Min subtotal" className={inputCls} {...register("minSubtotal")} aria-label="Minimum subtotal" />
              <input type="date" className={inputCls} {...register("expiresAt")} aria-label="Expiry date" />
            </div>
            <AdminButton type="submit" className="mt-2">Create coupon</AdminButton>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/* ============================= Analytics ============================ */
export function AnalyticsAdmin() {
  const products = useAdmin((s) => s.products);
  const [range, setRange] = useState<"3m" | "6m">("6m");
  const data = range === "3m" ? revenueByMonth.slice(-3) : revenueByMonth;
  const revenue = data.reduce((s, m) => s + m.revenue, 0);
  const orders = data.reduce((s, m) => s + m.orders, 0);
  const funnel = [
    { label: "Sessions", value: 48200 },
    { label: "Product views", value: 21400 },
    { label: "Added to bag", value: 3920 },
    { label: "Checkout started", value: 1610 },
    { label: "Orders", value: orders },
  ];
  const byFabric = useMemo(() => {
    const m = new Map<string, number>();
    products.forEach((p) => m.set(p.fabric.split(" ")[0], (m.get(p.fabric.split(" ")[0]) ?? 0) + p.popularity));
    const colors = ["#3b4426", "#a4643f", "#c8b595", "#8c8173", "#5d6a3f", "#161513"];
    return [...m.entries()].map(([label, value], i) => ({ label, value, color: colors[i % colors.length] }));
  }, [products]);
  return (
    <div>
      <AdminPageHeader
        title="Analytics"
        description="Sales performance (mock data)"
        actions={
          <div className="flex rounded-md border border-ink/15 bg-ivory p-0.5">
            {(["3m", "6m"] as const).map((r) => (
              <button key={r} onClick={() => setRange(r)} className={cn("rounded px-3 py-1.5 text-xs", range === r ? "bg-ink text-ivory" : "text-ink/70")}>{r === "3m" ? "3 months" : "6 months"}</button>
            ))}
          </div>
        }
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Revenue" value={revenue} delta={12.4} money icon={IndianRupee} />
        <StatCard i={1} label="Orders" value={orders} delta={8.1} icon={ShoppingBag} />
        <StatCard i={2} label="Avg. order value" value={Math.round(revenue / orders)} delta={3.9} money icon={BarChart3} />
        <StatCard i={3} label="Conversion" value={Math.round((orders / 48200) * 1000) / 10} delta={0.4} icon={Percent} />
      </div>
      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <Panel title="Revenue trend" className="xl:col-span-2"><RevenueChart key={range} data={data} /></Panel>
        <Panel title="By fabric"><Donut data={byFabric} size={160} /></Panel>
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Panel title="Conversion funnel">
          <BarList data={funnel} format={(n) => n.toLocaleString("en-IN")} />
        </Panel>
        <Panel title="Where shoppers come from">
          <BarList data={trafficSources.map((t) => ({ label: t.source, value: t.share }))} />
        </Panel>
      </div>
    </div>
  );
}

/* ============================== Settings ============================ */
const settingsSchema = z.object({
  storeName: z.string().min(2),
  email: z.email(),
  phone: z.string().min(8),
  freeShipping: z.coerce.number<number>().min(0),
  flatShipping: z.coerce.number<number>().min(0),
  dispatchDays: z.string().min(2),
  razorpayKeyId: z.string().regex(/^$|^rzp_(test|live)_[A-Za-z0-9]+$/, "Should look like rzp_test_xxxxx"),
  cod: z.boolean(),
  announcement: z.string().max(120),
});

export function SettingsAdmin() {
  const { register, handleSubmit, formState } = useForm<z.infer<typeof settingsSchema>>({
    resolver: zodResolver(settingsSchema),
    defaultValues: { storeName: "Vetrillai Clothing", email: "hello@vetrillai.in", phone: "+91 00000 00000", freeShipping: 1999, flatShipping: 99, dispatchDays: "10–12 days", razorpayKeyId: "", cod: true, announcement: "Complimentary shipping on orders above ₹1,999" },
  });
  const save = async () => {
    await new Promise((r) => setTimeout(r, 600));
    toast.success("Settings saved", { description: "Stored for this session — persisted via Supabase in the next phase." });
  };
  const e = formState.errors;
  return (
    <form onSubmit={handleSubmit(save)} noValidate>
      <AdminPageHeader title="Store settings" description="General, shipping and payment configuration" actions={<AdminButton type="submit" disabled={formState.isSubmitting}>{formState.isSubmitting ? "Saving…" : "Save changes"}</AdminButton>} />
      <div className="grid gap-6 xl:grid-cols-2">
        <Panel title="General">
          <div className="grid gap-4">
            <S label="Store name" error={e.storeName?.message}><input className={inputCls} {...register("storeName")} /></S>
            <S label="Support email" error={e.email?.message}><input className={inputCls} {...register("email")} /></S>
            <S label="Support phone"><input className={inputCls} {...register("phone")} /></S>
            <S label="Announcement bar"><input className={inputCls} {...register("announcement")} /></S>
          </div>
        </Panel>
        <Panel title="Shipping">
          <div className="grid gap-4 sm:grid-cols-2">
            <S label="Free shipping above (₹)"><input type="number" className={inputCls} {...register("freeShipping")} /></S>
            <S label="Flat shipping (₹)"><input type="number" className={inputCls} {...register("flatShipping")} /></S>
            <S label="Dispatch time"><input className={inputCls} {...register("dispatchDays")} /></S>
            <label className="flex items-center gap-3 self-end pb-2 text-sm"><input type="checkbox" className="size-4 accent-[var(--color-olive)]" {...register("cod")} /> Enable Cash on Delivery</label>
          </div>
        </Panel>
        <Panel title="Payments · Razorpay" className="xl:col-span-2">
          <div className="grid gap-4 lg:grid-cols-2">
            <S label="Key ID (public)" error={e.razorpayKeyId?.message}><input placeholder="rzp_test_xxxxxxxx" className={inputCls} {...register("razorpayKeyId")} /></S>
            <div className="rounded-lg bg-sand/60 p-4 text-xs leading-relaxed text-ink/75">
              The <strong>Key Secret</strong> must never be entered here. Add <code className="rounded bg-ivory px-1">RAZORPAY_KEY_SECRET</code> and <code className="rounded bg-ivory px-1">RAZORPAY_WEBHOOK_SECRET</code> as encrypted environment variables in Vercel; they will be read only by server-side API routes.
            </div>
          </div>
        </Panel>
      </div>
    </form>
  );
}

function S({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-1.5 text-xs font-medium text-ink/70">{label}</p>
      {children}
      {error && <p className="mt-1 text-xs text-destructive">{error}</p>}
    </div>
  );
}

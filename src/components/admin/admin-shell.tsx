"use client";

import { AnimatePresence, motion } from "motion/react";
import { BarChart3, Bell, Boxes, ExternalLink, FolderTree, LayoutDashboard, Menu, Package, Search, Settings, ShoppingCart, TicketPercent, Users, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { SITE } from "@/constants/site";
import { useEscape, useFocusTrap, useLockScroll } from "@/hooks/use-overlay";
import { cn } from "@/lib/utils";
import { useAdmin } from "@/stores/admin";

const NAV = [
  { group: "Overview", items: [{ href: "/admin", label: "Dashboard", icon: LayoutDashboard }, { href: "/admin/analytics", label: "Analytics", icon: BarChart3 }] },
  {
    group: "Catalogue",
    items: [
      { href: "/admin/products", label: "Products", icon: Package },
      { href: "/admin/categories", label: "Categories", icon: FolderTree },
      { href: "/admin/inventory", label: "Inventory", icon: Boxes },
    ],
  },
  {
    group: "Sales",
    items: [
      { href: "/admin/orders", label: "Orders", icon: ShoppingCart },
      { href: "/admin/customers", label: "Customers", icon: Users },
      { href: "/admin/coupons", label: "Coupons", icon: TicketPercent },
    ],
  },
  { group: "Store", items: [{ href: "/admin/settings", label: "Settings", icon: Settings }] },
];

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const pending = useAdmin((s) => s.orders.filter((o) => o.status === "pending" || o.status === "confirmed").length);
  return (
    <div className="flex h-full flex-col">
      <Link href="/admin" onClick={onNavigate} className="flex items-center gap-3 px-6 py-6">
        <Image src={SITE.logo.wordmarkTextLight} alt={SITE.name} width={856} height={134} className="h-6 w-auto" />
        <span className="rounded-sm bg-beige/20 px-1.5 py-0.5 text-[11px] tracking-[0.2em] text-beige uppercase">Admin</span>
      </Link>
      <nav className="flex-1 space-y-7 overflow-y-auto px-3 py-2" aria-label="Admin">
        {NAV.map((g) => (
          <div key={g.group}>
            <p className="mb-2 px-3 text-[11px] tracking-[0.22em] text-sidebar-foreground/40 uppercase">{g.group}</p>
            <ul className="space-y-0.5">
              {g.items.map((n) => {
                const active = n.href === "/admin" ? pathname === "/admin" : pathname.startsWith(n.href);
                return (
                  <li key={n.href}>
                    <Link href={n.href} onClick={onNavigate} aria-current={active ? "page" : undefined} className={cn("relative flex items-center gap-3 rounded-md px-3 py-2.5 text-sm transition-colors", active ? "text-ink" : "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground")}>
                      {active && <motion.span layoutId="admin-nav" className="absolute inset-0 rounded-md bg-beige" transition={{ type: "spring", stiffness: 400, damping: 35 }} />}
                      <n.icon className="relative size-4" />
                      <span className="relative flex-1">{n.label}</span>
                      {n.href === "/admin/orders" && pending > 0 && <span className="relative rounded-full bg-clay px-1.5 text-[11px] text-ivory">{pending}</span>}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
      <div className="border-t border-sidebar-border p-4">
        <Link href="/" className="flex items-center justify-between rounded-md px-3 py-2.5 text-sm text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground">
          View storefront <ExternalLink className="size-3.5" />
        </Link>
        <div className="mt-3 flex items-center gap-3 px-3">
          <span className="flex size-9 items-center justify-center rounded-full bg-olive text-xs text-ivory">VA</span>
          <div className="text-xs">
            <p className="text-sidebar-foreground">Vetrillai Admin</p>
            <p className="text-sidebar-foreground/50">Owner · demo session</p>
          </div>
        </div>
      </div>
    </div>
  );
}

export function AdminShell({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const [notif, setNotif] = useState(false);
  useLockScroll(open);
  useEscape(open || notif, () => {
    setOpen(false);
    setNotif(false);
  });
  const drawerRef = useFocusTrap<HTMLElement>(open);
  const pathname = usePathname();
  const products = useAdmin((s) => s.products);
  const lowStock = products.filter((p) => p.stock < 10);
  const [prevPath, setPrevPath] = useState(pathname);
  if (prevPath !== pathname) {
    setPrevPath(pathname);
    setOpen(false);
    setNotif(false);
  }

  return (
    <div className="min-h-dvh bg-[#f4f1eb] lg:grid lg:grid-cols-[260px_1fr]">
      <aside className="sticky top-0 hidden h-dvh bg-sidebar lg:block">
        <SidebarContent />
      </aside>

      <AnimatePresence>
        {open && (
          <>
            <motion.div className="fixed inset-0 z-50 bg-ink/50 lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(false)} />
            <motion.aside ref={drawerRef} role="dialog" aria-modal="true" aria-label="Admin menu" className="fixed inset-y-0 left-0 z-50 w-72 bg-sidebar lg:hidden" initial={{ x: "-100%" }} animate={{ x: 0 }} exit={{ x: "-100%" }} transition={{ duration: 0.5, ease: [0.76, 0, 0.24, 1] }}>
              <button onClick={() => setOpen(false)} className="absolute top-3 right-2 inline-flex size-11 items-center justify-center text-sidebar-foreground" aria-label="Close menu">
                <X className="size-5" />
              </button>
              <SidebarContent onNavigate={() => setOpen(false)} />
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-ink/8 bg-[#f4f1eb]/85 px-4 backdrop-blur-lg sm:px-8">
          <button onClick={() => setOpen(true)} className="inline-flex size-10 items-center justify-center rounded-md hover:bg-ink/5 lg:hidden" aria-label="Open admin menu">
            <Menu className="size-5" />
          </button>
          <label className="flex h-10 max-w-md flex-1 items-center gap-2 rounded-md border border-ink/10 bg-ivory px-3 text-sm focus-within:border-ink/40">
            <Search className="size-4 text-taupe" />
            <input placeholder="Search orders, products, customers…" className="w-full bg-transparent outline-none placeholder:text-taupe" aria-label="Admin search" />
          </label>
          <div className="relative ml-auto">
            <button onClick={() => setNotif((v) => !v)} className="relative inline-flex size-10 items-center justify-center rounded-md hover:bg-ink/5" aria-label="Notifications" aria-expanded={notif}>
              <Bell className="size-5 stroke-[1.4]" />
              {lowStock.length > 0 && <span className="absolute top-2 right-2 size-2 rounded-full bg-clay" />}
            </button>
            <AnimatePresence>
              {notif && (
                <motion.div initial={{ opacity: 0, y: -6, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.2 }} className="absolute right-0 mt-2 w-80 origin-top-right rounded-lg border border-ink/10 bg-ivory p-2 shadow-xl">
                  <p className="px-3 py-2 text-xs tracking-wider text-taupe uppercase">Alerts</p>
                  {lowStock.length === 0 && <p className="px-3 py-4 text-sm text-taupe">All caught up.</p>}
                  {lowStock.map((p) => (
                    <Link key={p.id} href="/admin/inventory" className="flex items-center gap-3 rounded-md px-3 py-2 text-sm hover:bg-sand">
                      <span className={cn("size-2 rounded-full", p.stock === 0 ? "bg-destructive" : "bg-clay")} />
                      <span className="flex-1 truncate">{p.name}</span>
                      <span className="text-xs text-taupe">{p.stock === 0 ? "Sold out" : `${p.stock} left`}</span>
                    </Link>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </header>
        <motion.main key={pathname} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }} className="min-w-0 flex-1 p-4 sm:p-8">
          {children}
        </motion.main>
      </div>
    </div>
  );
}

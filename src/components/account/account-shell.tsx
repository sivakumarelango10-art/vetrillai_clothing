"use client";

import { motion } from "motion/react";
import { Bell, Heart, LayoutDashboard, LayoutGrid, LogOut, MapPin, Package, Settings } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { isStaff } from "@/lib/admin-sections";
import { cn } from "@/lib/utils";
import { signOutAction } from "@/server/actions/auth";
import type { CurrentUser } from "@/types";
import { LuxeButton } from "../shared/luxe-button";

const NAV = [
  { href: "/account", label: "Overview", icon: LayoutGrid },
  { href: "/account/orders", label: "Orders", icon: Package },
  { href: "/account/notifications", label: "Notifications", icon: Bell },
  { href: "/account/addresses", label: "Addresses", icon: MapPin },
  { href: "/account/wishlist", label: "Wishlist", icon: Heart },
  { href: "/account/settings", label: "Settings", icon: Settings },
];

export function AccountShell({ user, unread, children }: { user: CurrentUser; unread: number; children: React.ReactNode }) {
  const pathname = usePathname();
  const nav = isStaff(user.role) ? [{ href: "/admin", label: "Admin panel", icon: LayoutDashboard }, ...NAV.slice(1)] : NAV;
  const tabs = useRef<HTMLElement>(null);
  // On phones the tabs scroll sideways: bring the open one into view.
  useEffect(() => {
    const open = tabs.current?.querySelector<HTMLElement>("[aria-current]");
    if (open) tabs.current!.scrollLeft = open.offsetLeft - (tabs.current!.clientWidth - open.offsetWidth) / 2;
  }, [pathname]);
  return (
    <div className="container-luxe pt-8 pb-24 lg:pt-14">
      <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="eyebrow text-olive">My account</p>
          <h1 className="display-lg mt-3 break-words">
            Hello, <span className="italic">{user.fullName.split(" ")[0] || "there"}</span>
          </h1>
        </div>
        <form action={signOutAction} className="hidden lg:block">
          <LuxeButton type="submit" variant="outline" size="sm">
            <LogOut /> Sign out
          </LuxeButton>
        </form>
      </div>
      <div className="grid gap-10 lg:grid-cols-[230px_1fr] lg:gap-14">
        <nav ref={tabs} aria-label="Account" className="no-scrollbar relative -mx-4 min-[375px]:-mx-5 flex gap-1 overflow-x-auto px-4 min-[375px]:px-5 lg:mx-0 lg:flex-col lg:px-0">
          {nav.map((n) => {
            const active = n.href === "/account" ? pathname === "/account" : pathname.startsWith(n.href);
            return (
              <Link key={n.href} href={n.href} aria-current={active ? "page" : undefined} className={cn("relative flex min-h-11 shrink-0 items-center gap-3 px-4 py-3 text-sm transition-colors", active ? "text-ivory" : "text-ink/70 hover:text-ink")}>
                {active && <motion.span layoutId="account-nav" className="absolute inset-0 -z-0 bg-ink" transition={{ type: "spring", stiffness: 380, damping: 34 }} />}
                <n.icon className="relative size-4" />
                <span className="relative">{n.label}</span>
                {n.href === "/account/notifications" && unread > 0 && (
                  <span className="relative inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-clay px-1.5 text-[11px] text-ivory tabular-nums">
                    {unread > 99 ? "99+" : unread}
                    <span className="sr-only"> new</span>
                  </span>
                )}
              </Link>
            );
          })}
          <form action={signOutAction} className="shrink-0 lg:mt-6 lg:border-t lg:border-ink/10 lg:pt-3">
            <button type="submit" className="flex min-h-11 items-center gap-3 px-4 py-3 text-sm text-ink/70 hover:text-destructive">
              <LogOut className="size-4" /> Sign out
            </button>
          </form>
        </nav>
        <div key={pathname} className="page-enter min-w-0">
          {children}
        </div>
      </div>
    </div>
  );
}

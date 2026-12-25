"use client";

import { motion } from "motion/react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { cn } from "@/lib/utils";

/** Segmented switch between sign-in and registration. Hidden on recovery pages. */
export function AuthTabs() {
  const pathname = usePathname();
  const next = useSearchParams().get("next");
  if (pathname !== "/login" && pathname !== "/register") return null;
  const tabs = [
    { href: "/login", label: "Sign in" },
    { href: "/register", label: "Create account" },
  ];
  return (
    <nav aria-label="Account access" className="mb-8 grid grid-cols-2 rounded-full border border-ink/12 bg-paper p-1">
      {tabs.map((t) => {
        const active = pathname === t.href;
        return (
          <Link key={t.href} href={next ? `${t.href}?next=${encodeURIComponent(next)}` : t.href} aria-current={active ? "page" : undefined} className={cn("relative flex h-11 items-center justify-center rounded-full text-[13px] font-semibold transition-colors", active ? "text-ivory" : "text-ink/65 hover:text-ink")}>
            {active && <motion.span layoutId="auth-tab" className="absolute inset-0 rounded-full bg-ink" transition={{ type: "spring", stiffness: 420, damping: 36 }} />}
            <span className="relative">{t.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

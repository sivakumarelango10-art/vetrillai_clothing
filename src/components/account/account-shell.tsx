"use client";

import { motion } from "motion/react";
import { Heart, LayoutGrid, LogOut, MapPin, Package, Settings } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { DEMO_PROFILE } from "@/services/auth";
import { useAuth, useUI } from "@/stores/ui";
import { LuxeButton, LuxeLink } from "../shared/luxe-button";

const NAV = [
  { href: "/account", label: "Overview", icon: LayoutGrid },
  { href: "/account/orders", label: "Orders", icon: Package },
  { href: "/account/addresses", label: "Addresses", icon: MapPin },
  { href: "/account/wishlist", label: "Wishlist", icon: Heart },
  { href: "/account/settings", label: "Settings", icon: Settings },
];

export function AccountShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const hydrated = useUI((s) => s.hydrated);
  const user = useAuth((s) => s.user);
  const setUser = useAuth((s) => s.setUser);
  const signOut = useAuth((s) => s.signOut);

  if (!hydrated) {
    return (
      <div className="container-luxe py-16">
        <div className="skeleton-shimmer h-12 w-72" />
        <div className="skeleton-shimmer mt-10 h-80" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="container-luxe flex flex-col items-center py-24 text-center">
        <p className="eyebrow text-olive">My account</p>
        <h1 className="display-md mt-3">Sign in to continue</h1>
        <p className="mt-3 max-w-sm text-sm text-taupe">View orders, track deliveries and manage your saved addresses.</p>
        <div className="mt-10 flex flex-wrap justify-center gap-3">
          <LuxeLink href={`/login?next=${encodeURIComponent(pathname)}`}>Sign in</LuxeLink>
          <LuxeLink href="/register" variant="outline">Create account</LuxeLink>
        </div>
        <button
          onClick={() => {
            setUser(DEMO_PROFILE);
            toast("Previewing the account area", { description: "Sample data only — no real account was created." });
          }}
          className="eyebrow link-underline mt-8 text-taupe"
        >
          Preview the account area (sample data)
        </button>
      </div>
    );
  }

  const logout = () => {
    signOut();
    toast("Preview closed");
    router.push("/");
  };

  return (
    <div className="container-luxe pt-8 pb-24 lg:pt-14">
      <p className="mb-8 border border-olive/20 bg-olive/[0.06] px-4 py-3 text-[13px] leading-relaxed text-ink/80" role="status">
        You&apos;re viewing a <strong className="font-semibold">preview with sample data</strong>. Real accounts, orders and saved details arrive with secure sign-in.
      </p>
      <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow text-olive">My account</p>
          <h1 className="display-lg mt-3">
            Hello, <span className="italic">{user.firstName}</span>
          </h1>
        </div>
        <LuxeButton variant="outline" size="sm" onClick={logout} className="hidden lg:inline-flex">
          <LogOut /> Exit preview
        </LuxeButton>
      </div>
      <div className="grid gap-10 lg:grid-cols-[230px_1fr] lg:gap-14">
        <nav aria-label="Account" className="no-scrollbar -mx-4 min-[375px]:-mx-5 flex gap-1 overflow-x-auto px-4 min-[375px]:px-5 lg:mx-0 lg:flex-col lg:px-0">
          {NAV.map((n) => {
            const active = n.href === "/account" ? pathname === "/account" : pathname.startsWith(n.href);
            return (
              <Link key={n.href} href={n.href} aria-current={active ? "page" : undefined} className={cn("relative flex min-h-11 shrink-0 items-center gap-3 px-4 py-3 text-sm transition-colors", active ? "text-ivory" : "text-ink/70 hover:text-ink")}>
                {active && <motion.span layoutId="account-nav" className="absolute inset-0 -z-0 bg-ink" transition={{ type: "spring", stiffness: 380, damping: 34 }} />}
                <n.icon className="relative size-4" />
                <span className="relative">{n.label}</span>
              </Link>
            );
          })}
          <button onClick={logout} className="flex shrink-0 items-center gap-3 px-4 py-3 text-sm text-ink/70 hover:text-destructive lg:mt-6 lg:border-t lg:border-ink/10 lg:pt-6">
            <LogOut className="size-4" /> Exit preview
          </button>
        </nav>
        <motion.div key={pathname} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }} className="min-w-0">
          {children}
        </motion.div>
      </div>
    </div>
  );
}

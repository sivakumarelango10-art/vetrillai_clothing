"use client";

import { motion } from "motion/react";
import { Heart, LayoutGrid, LogOut, MapPin, Package, Settings } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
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
            setUser({ id: "user-demo", firstName: "Aishwarya", lastName: "Raman", email: "aishwarya@example.com", phone: "9840012345" });
            toast.success("Signed in with the demo account");
          }}
          className="eyebrow link-underline mt-8 text-taupe"
        >
          Explore with a demo account
        </button>
      </div>
    );
  }

  const logout = () => {
    signOut();
    toast("You've been signed out");
    router.push("/");
  };

  return (
    <div className="container-luxe pt-10 pb-24 lg:pt-14">
      <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow text-olive">My account</p>
          <h1 className="display-lg mt-3">
            Hello, <span className="italic">{user.firstName}</span>
          </h1>
        </div>
        <LuxeButton variant="outline" size="sm" onClick={logout} className="hidden lg:inline-flex">
          <LogOut /> Sign out
        </LuxeButton>
      </div>
      <div className="grid gap-10 lg:grid-cols-[230px_1fr] lg:gap-14">
        <nav aria-label="Account" className="no-scrollbar -mx-5 flex gap-1 overflow-x-auto px-5 lg:mx-0 lg:flex-col lg:px-0">
          {NAV.map((n) => {
            const active = n.href === "/account" ? pathname === "/account" : pathname.startsWith(n.href);
            return (
              <Link key={n.href} href={n.href} aria-current={active ? "page" : undefined} className={cn("relative flex shrink-0 items-center gap-3 px-4 py-3 text-sm transition-colors", active ? "text-ivory" : "text-ink/70 hover:text-ink")}>
                {active && <motion.span layoutId="account-nav" className="absolute inset-0 -z-0 bg-ink" transition={{ type: "spring", stiffness: 380, damping: 34 }} />}
                <n.icon className="relative size-4" />
                <span className="relative">{n.label}</span>
              </Link>
            );
          })}
          <button onClick={logout} className="flex shrink-0 items-center gap-3 px-4 py-3 text-sm text-ink/70 hover:text-destructive lg:mt-6 lg:border-t lg:border-ink/10 lg:pt-6">
            <LogOut className="size-4" /> Sign out
          </button>
        </nav>
        <motion.div key={pathname} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }} className="min-w-0">
          {children}
        </motion.div>
      </div>
    </div>
  );
}

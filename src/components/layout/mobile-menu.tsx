"use client";

import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, ChevronRight, Heart, Search, ShoppingBag, User, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { useSite } from "@/cms/client/site-context";
import { RETURN_POLICY } from "@/constants/site";
import { useEscape, useFocusTrap, useLockScroll } from "@/hooks/use-overlay";
import { newTab } from "@/lib/utils";
import { useCart } from "@/stores/cart";
import { useSession, useUI } from "@/stores/ui";
import { useWishlist } from "@/stores/wishlist";
import { EASE } from "../motion/reveal";
import { Followers } from "../shared/followers";
import { Instagram } from "../shared/icons";
import { Logo } from "./logo";

/** Left navigation drawer for phones and tablets (hidden from xl up). */
export function MobileMenu() {
  const site = useSite();
  const primary = site.header.navigation
    .filter((n) => n.visible)
    .flatMap((n) => [{ label: n.label, href: n.href || "/shop" }, ...(n.type === "link" ? [] : n.children.filter((c) => c.visible).map((c) => ({ label: c.label, href: c.href })))])
    .filter((l, i, arr) => arr.findIndex((x) => x.href === l.href) === i)
    .slice(0, 9);
  const open = useUI((s) => s.menuOpen);
  const setOpen = useUI((s) => s.setMenuOpen);
  const setCartOpen = useUI((s) => s.setCartOpen);
  const hydrated = useUI((s) => s.hydrated);
  const signedIn = useSession((s) => Boolean(s.userId));
  const cartCount = useCart((s) => s.items.reduce((n, i) => n + i.quantity, 0));
  const wishCount = useWishlist((s) => s.ids.length);
  const router = useRouter();
  const pathname = usePathname();
  const [q, setQ] = useState("");
  const panelRef = useFocusTrap<HTMLDivElement>(open);
  useLockScroll(open);
  useEscape(open, () => setOpen(false));

  const search = (e: React.FormEvent) => {
    e.preventDefault();
    if (!q.trim()) return;
    setOpen(false);
    router.push(`/shop?q=${encodeURIComponent(q.trim())}`);
    setQ("");
  };

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div className="fixed inset-0 z-[60] bg-ink/45 backdrop-blur-[2px] xl:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }} onClick={() => setOpen(false)} />
          <motion.div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-label="Menu"
            className="fixed inset-y-0 left-0 z-[61] flex w-[88vw] max-w-[420px] flex-col bg-ivory shadow-[30px_0_80px_-30px_rgba(0,0,0,0.4)] xl:hidden"
            initial={{ x: "-100%" }}
            animate={{ x: 0 }}
            exit={{ x: "-100%" }}
            transition={{ duration: 0.45, ease: [0.32, 0.72, 0, 1] }}
            drag="x"
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={{ left: 0.5, right: 0 }}
            onDragEnd={(_, info) => info.offset.x < -90 && setOpen(false)}
          >
            <div className="flex h-[var(--header-h)] shrink-0 items-center justify-between border-b border-ink/8 pr-2 pl-5">
              <Logo src={site.header.mobileLogo || site.header.logo} alt={site.header.logoAlt} width={site.header.logoWidthMobile} />
              <button data-autofocus onClick={() => setOpen(false)} aria-label="Close menu" className="inline-flex size-11 items-center justify-center rounded-full hover:bg-ink/5">
                <X className="size-5 stroke-[1.5]" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto overscroll-contain" onPointerDownCapture={(e) => e.stopPropagation()}>
              {site.header.mobileMenu.showSearch && (
              <form onSubmit={search} role="search" className="px-5 pt-5">
                <label className="flex h-12 items-center gap-3 border border-ink/15 bg-paper px-4 focus-within:border-ink">
                  <Search className="size-4 shrink-0 text-taupe" />
                  <input value={q} onChange={(e) => setQ(e.target.value)} type="search" enterKeyHint="search" placeholder="Search kurtis, maxis, sets…" aria-label="Search products" className="w-full bg-transparent text-base outline-none placeholder:text-taupe" />
                </label>
              </form>
              )}

              <nav aria-label="Mobile" className="px-5 pt-4">
                <ul>
                  {primary.map((l, i) => (
                    <motion.li key={l.href} initial={{ opacity: 0, x: -16 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.08 + i * 0.04, duration: 0.45, ease: EASE }} className="border-b border-ink/8">
                      {/* Another page closes the menu by itself; the page that is already open has to do it here. */}
                      <Link href={l.href} {...newTab(l.href)} aria-current={pathname === l.href ? "page" : undefined} onClick={() => pathname === l.href && setOpen(false)} className="flex min-h-14 items-center justify-between font-display text-[1.4rem] leading-none tracking-[0.08em] text-ink uppercase active:text-olive">
                        {l.label}
                        <ChevronRight className="size-4 text-taupe" />
                      </Link>
                    </motion.li>
                  ))}
                </ul>
              </nav>

              {site.header.mobileMenu.showCategories && (
              <motion.section initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.25 }} className="pt-7" aria-label="Shop by category">
                <p className="eyebrow px-5 text-taupe">Shop by category</p>
                <div className="no-scrollbar mt-3 flex snap-x gap-3 overflow-x-auto scroll-pl-5 px-5 pb-1">
                  {site.catalog.categories.map((c) => (
                    <Link key={c.slug} href={`/shop?category=${c.slug}`} className="w-32 shrink-0 snap-start">
                      <div className="relative aspect-[3/4] overflow-hidden bg-sand">
                        <Image src={c.image} alt="" fill sizes="128px" className="object-cover object-top" />
                      </div>
                      <p className="mt-2 text-[13px] font-medium leading-tight">{c.name}</p>
                    </Link>
                  ))}
                </div>
              </motion.section>
              )}

              <motion.ul initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3 }} className="mt-7 border-t border-ink/8 px-5">
                <li>
                  <Link href="/account" className="flex min-h-13 items-center gap-3 border-b border-ink/8 text-[15px]">
                    <User className="size-[18px] stroke-[1.5]" /> <span className="flex-1">{signedIn ? "My account" : "Sign in / Register"}</span>
                    <ArrowRight className="size-4 text-taupe" />
                  </Link>
                </li>
                <li>
                  <Link href="/wishlist" className="flex min-h-13 items-center gap-3 border-b border-ink/8 text-[15px]">
                    <Heart className="size-[18px] stroke-[1.5]" /> <span className="flex-1">Wishlist</span>
                    {hydrated && wishCount > 0 && <span className="rounded-full bg-olive px-2 py-0.5 text-[11px] font-semibold text-ivory">{wishCount}</span>}
                  </Link>
                </li>
                <li>
                  <button onClick={() => setCartOpen(true)} className="flex min-h-13 w-full items-center gap-3 border-b border-ink/8 text-left text-[15px]">
                    <ShoppingBag className="size-[18px] stroke-[1.5]" /> <span className="flex-1">Shopping bag</span>
                    {hydrated && cartCount > 0 && <span className="rounded-full bg-olive px-2 py-0.5 text-[11px] font-semibold text-ivory">{cartCount}</span>}
                  </button>
                </li>
              </motion.ul>

              <div className="grid grid-cols-2 gap-x-4 gap-y-1 px-5 py-6 text-[13px] text-ink/70">
                <a href={site.settings.store.whatsapp} target="_blank" rel="noreferrer" className="flex min-h-11 items-center">Contact us</a>
                <Link href="/faq" className="flex min-h-11 items-center">FAQ</Link>
                <Link href="/shipping-policy" className="flex min-h-11 items-center">Shipping</Link>
                <Link href="/returns" className="flex min-h-11 items-center">{RETURN_POLICY}</Link>
              </div>
            </div>

            <div className="flex shrink-0 items-center justify-between border-t border-ink/8 px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
              <p className="font-display text-lg text-olive italic">{site.header.mobileMenu.tagline}</p>
              <a href={site.settings.store.instagram} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-3 text-xs text-ink/70">
                <span className="sr-only">Vetrillai on Instagram, </span>
                <Followers />
                <span className="inline-flex size-11 items-center justify-center rounded-full border border-ink/12 text-ink">
                  <Instagram className="size-[18px]" />
                </span>
              </a>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}

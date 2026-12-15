"use client";

import { AnimatePresence, motion, useMotionValueEvent, useScroll } from "motion/react";
import { Heart, Menu, Search, ShoppingBag, User } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { ANNOUNCEMENTS } from "@/constants/site";
import { categories, collections } from "@/data/products";
import { cn } from "@/lib/utils";
import { useCart } from "@/stores/cart";
import { useAuth, useUI } from "@/stores/ui";
import { useWishlist } from "@/stores/wishlist";
import { EASE } from "../motion/reveal";
import { Logo } from "./logo";

export function AnnouncementBar() {
  const [i, setI] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setI((v) => (v + 1) % ANNOUNCEMENTS.length), 4200);
    return () => clearInterval(t);
  }, []);
  return (
    <div className="relative z-50 flex h-9 items-center justify-center overflow-hidden bg-olive px-4 text-ivory">
      <AnimatePresence mode="wait" initial={false}>
        <motion.p
          key={i}
          initial={{ y: 14, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -14, opacity: 0 }}
          transition={{ duration: 0.55, ease: EASE }}
          className="truncate text-center text-[11px] tracking-[0.22em] uppercase"
        >
          {ANNOUNCEMENTS[i]}
        </motion.p>
      </AnimatePresence>
    </div>
  );
}

function CountBadge({ count }: { count: number }) {
  return (
    <AnimatePresence>
      {count > 0 && (
        <motion.span
          key={count}
          initial={{ scale: 0.4, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.4, opacity: 0 }}
          transition={{ type: "spring", stiffness: 500, damping: 22 }}
          className="absolute -top-0.5 -right-1 flex size-[17px] items-center justify-center rounded-full bg-olive text-[11px] font-medium text-ivory tabular-nums"
        >
          {count}
        </motion.span>
      )}
    </AnimatePresence>
  );
}

const iconBtn =
  "relative inline-flex size-10 items-center justify-center rounded-full text-ink transition-colors duration-300 hover:bg-ink/5 [&_svg]:size-[19px] [&_svg]:stroke-[1.4]";

export function Header() {
  const pathname = usePathname();
  const hydrated = useUI((s) => s.hydrated);
  const setCartOpen = useUI((s) => s.setCartOpen);
  const setSearchOpen = useUI((s) => s.setSearchOpen);
  const setMenuOpen = useUI((s) => s.setMenuOpen);
  const cartCount = useCart((s) => s.items.reduce((n, i) => n + i.quantity, 0));
  const wishCount = useWishlist((s) => s.ids.length);
  const user = useAuth((s) => s.user);
  const [hidden, setHidden] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [mega, setMega] = useState(false);
  const { scrollY } = useScroll();

  useMotionValueEvent(scrollY, "change", (y) => {
    const prev = scrollY.getPrevious() ?? 0;
    setScrolled(y > 24);
    setHidden(y > 260 && y > prev && !mega);
  });

  const [prevPath, setPrevPath] = useState(pathname);
  if (prevPath !== pathname) {
    setPrevPath(pathname);
    setMega(false);
  }

  return (
    <motion.header
      className={cn(
        "sticky top-0 z-40 transition-[background-color,box-shadow,border-color] duration-500",
        scrolled || mega ? "border-b border-ink/8 bg-ivory/90 shadow-[0_8px_30px_-20px_rgba(22,21,19,0.25)] backdrop-blur-xl" : "border-b border-transparent bg-ivory",
      )}
      animate={{ y: hidden ? "-100%" : "0%" }}
      transition={{ duration: 0.45, ease: EASE }}
      onMouseLeave={() => setMega(false)}
    >
      <div className="container-luxe grid h-[var(--header-h)] grid-cols-[1fr_auto_1fr] items-center gap-2 sm:gap-4">
        {/* left */}
        <div className="-ml-2 flex items-center sm:ml-0 sm:gap-1">
          <button className={cn(iconBtn, "xl:hidden")} aria-label="Open menu" aria-haspopup="dialog" onClick={() => setMenuOpen(true)}>
            <Menu />
          </button>
          <button className={cn(iconBtn, "xl:hidden")} aria-label="Search" onClick={() => setSearchOpen(true)}>
            <Search />
          </button>
          <nav aria-label="Primary" className="hidden items-center gap-7 whitespace-nowrap xl:flex">
            <button
              className={cn("nav-link link-underline py-2 text-ink", mega && "[background-size:100%_1px]")}
              onMouseEnter={() => setMega(true)}
              onFocus={() => setMega(true)}
              onClick={() => setMega((v) => !v)}
              aria-expanded={mega}
              aria-controls="mega-menu"
            >
              Shop
            </button>
            <Link href="/shop?sort=newest" className="nav-link link-underline py-2" onMouseEnter={() => setMega(false)}>
              New In
            </Link>
            <Link href="/collections/the-kalamkari-edit" className="nav-link link-underline py-2" onMouseEnter={() => setMega(false)}>
              Collections
            </Link>
            <Link href="/about" className="nav-link link-underline py-2" aria-current={pathname === "/about" ? "page" : undefined} onMouseEnter={() => setMega(false)}>
              Our Story
            </Link>
          </nav>
        </div>

        {/* center */}
        <Logo className="h-[18px] min-[360px]:h-5 min-[400px]:h-6 sm:h-7 lg:h-8" priority />

        {/* right */}
        <div className="-mr-2 flex items-center justify-end sm:mr-0 sm:gap-1">
          <button className={cn(iconBtn, "hidden xl:inline-flex")} aria-label="Search" onClick={() => setSearchOpen(true)}>
            <Search />
          </button>
          <Link href={user ? "/account" : "/login"} className={cn(iconBtn, "hidden sm:inline-flex")} aria-label="Account">
            <User />
          </Link>
          <Link href="/wishlist" className={iconBtn} aria-label={`Wishlist, ${wishCount} ${wishCount === 1 ? "item" : "items"}`}>
            <Heart />
            {hydrated && <CountBadge count={wishCount} />}
          </Link>
          <button className={iconBtn} aria-label={`Shopping bag, ${cartCount} ${cartCount === 1 ? "item" : "items"}`} onClick={() => setCartOpen(true)}>
            <ShoppingBag />
            {hydrated && <CountBadge count={cartCount} />}
          </button>
        </div>
      </div>

      {/* mega menu */}
      <AnimatePresence>
        {mega && (
          <motion.div
            id="mega-menu"
            initial={{ opacity: 0, clipPath: "inset(0 0 100% 0)" }}
            animate={{ opacity: 1, clipPath: "inset(0 0 0% 0)" }}
            exit={{ opacity: 0, clipPath: "inset(0 0 100% 0)" }}
            transition={{ duration: 0.55, ease: EASE }}
            className="absolute inset-x-0 top-full hidden border-b border-ink/8 bg-ivory/95 backdrop-blur-xl xl:block"
          >
            <div className="container-luxe grid grid-cols-12 gap-10 py-12">
              <div className="col-span-3">
                <p className="eyebrow mb-6 text-taupe">Categories</p>
                <ul className="space-y-3.5">
                  {categories.map((c, i) => (
                    <motion.li key={c.slug} initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.08 + i * 0.05, ease: EASE }}>
                      <Link href={`/shop?category=${c.slug}`} className="font-display text-[1.7rem] leading-none text-ink transition-colors hover:text-olive">
                        {c.name}
                      </Link>
                    </motion.li>
                  ))}
                  <motion.li initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.35 }}>
                    <Link href="/shop" className="eyebrow link-underline mt-4 inline-block text-olive">
                      Shop all
                    </Link>
                  </motion.li>
                </ul>
              </div>
              <div className="col-span-2">
                <p className="eyebrow mb-6 text-taupe">Discover</p>
                <ul className="space-y-3 text-sm text-ink/80">
                  <li><Link className="link-underline" href="/shop?sort=newest">New Arrivals</Link></li>
                  <li><Link className="link-underline" href="/shop?sort=popular">Best Sellers</Link></li>
                  <li><Link className="link-underline" href="/shop?availability=in_stock">Ready to Ship</Link></li>
                  <li><Link className="link-underline" href="/wishlist">Your Wishlist</Link></li>
                </ul>
              </div>
              <div className="col-span-7 grid grid-cols-3 gap-5">
                {collections.slice(0, 3).map((c, i) => (
                  <motion.div key={c.slug} initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 + i * 0.07, duration: 0.7, ease: EASE }}>
                    <Link href={`/collections/${c.slug}`} className="group block">
                      <div className="relative aspect-[4/5] overflow-hidden bg-sand">
                        <Image src={c.image} alt={c.name} fill sizes="260px" className="object-cover transition-transform duration-[1.4s] ease-[var(--ease-luxe)] group-hover:scale-105" />
                      </div>
                      <p className="mt-3 font-display text-xl">{c.name}</p>
                    </Link>
                  </motion.div>
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.header>
  );
}

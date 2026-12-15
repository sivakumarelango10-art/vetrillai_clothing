"use client";

import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, ArrowUpRight, Search, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { NAV_LINKS, SITE } from "@/constants/site";
import { products } from "@/data/products";
import { formatPrice } from "@/lib/format";
import { filterAndSortProducts } from "@/services/products";
import { PRICE_BOUNDS } from "@/data/products";
import { useAuth, useUI } from "@/stores/ui";
import { EASE } from "../motion/reveal";
import { Logo } from "./logo";

function useLockScroll(locked: boolean) {
  useEffect(() => {
    if (!locked) return;
    const prev = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.documentElement.style.overflow = prev;
    };
  }, [locked]);
}

function useEscape(active: boolean, onClose: () => void) {
  useEffect(() => {
    if (!active) return;
    const fn = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", fn);
    return () => window.removeEventListener("keydown", fn);
  }, [active, onClose]);
}

/* ------------------------------------------------------------------ */
/* Mobile menu                                                         */
/* ------------------------------------------------------------------ */

export function MobileMenu() {
  const open = useUI((s) => s.menuOpen);
  const setOpen = useUI((s) => s.setMenuOpen);
  const user = useAuth((s) => s.user);
  const pathname = usePathname();
  useLockScroll(open);
  useEscape(open, () => setOpen(false));
  useEffect(() => setOpen(false), [pathname, setOpen]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[60] flex flex-col bg-ivory xl:hidden"
          initial={{ clipPath: "circle(0% at 32px 32px)" }}
          animate={{ clipPath: "circle(150% at 32px 32px)" }}
          exit={{ clipPath: "circle(0% at 32px 32px)" }}
          transition={{ duration: 0.75, ease: [0.76, 0, 0.24, 1] }}
          role="dialog"
          aria-modal="true"
          aria-label="Menu"
        >
          <div className="flex h-[var(--header-h)] items-center justify-between px-5">
            <button onClick={() => setOpen(false)} aria-label="Close menu" className="inline-flex size-10 items-center justify-center rounded-full hover:bg-ink/5">
              <X className="size-5 stroke-[1.4]" />
            </button>
            <Logo className="h-7" />
            <span className="size-10" />
          </div>
          <nav className="flex-1 overflow-y-auto px-6 pt-6 pb-10" aria-label="Mobile">
            <ul className="space-y-1">
              {NAV_LINKS.map((l, i) => (
                <motion.li
                  key={l.href}
                  initial={{ opacity: 0, y: 30 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.25 + i * 0.06, duration: 0.7, ease: EASE }}
                  className="border-b border-ink/8"
                >
                  <Link href={l.href} className="flex items-center justify-between py-4 font-display text-[2.1rem] leading-none text-ink active:text-olive">
                    {l.label}
                    <ArrowUpRight className="size-5 stroke-[1.2] text-taupe" />
                  </Link>
                </motion.li>
              ))}
            </ul>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.7 }} className="mt-10 grid grid-cols-2 gap-3 text-sm">
              <Link href={user ? "/account" : "/login"} className="eyebrow border border-ink/15 px-4 py-4 text-center">
                {user ? "My Account" : "Sign In"}
              </Link>
              <Link href="/wishlist" className="eyebrow border border-ink/15 px-4 py-4 text-center">
                Wishlist
              </Link>
              <Link href="/contact" className="eyebrow border border-ink/15 px-4 py-4 text-center">
                Contact
              </Link>
              <a href={SITE.instagram} target="_blank" rel="noreferrer" className="eyebrow border border-ink/15 px-4 py-4 text-center">
                Instagram
              </a>
            </motion.div>
            <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.85 }} className="mt-10 font-display text-xl text-olive italic">
              {SITE.promise}.
            </motion.p>
          </nav>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* ------------------------------------------------------------------ */
/* Search overlay                                                      */
/* ------------------------------------------------------------------ */

const SUGGESTIONS = ["Kalamkari", "Maxi", "Linen co-ord", "Three-piece", "Handloom", "Cotton"];

export function SearchOverlay() {
  const open = useUI((s) => s.searchOpen);
  const setOpen = useUI((s) => s.setSearchOpen);
  const pathname = usePathname();
  useLockScroll(open);
  useEscape(open, () => setOpen(false));
  useEffect(() => setOpen(false), [pathname, setOpen]);
  return <AnimatePresence>{open && <SearchPanel key="search" onClose={() => setOpen(false)} />}</AnimatePresence>;
}

function SearchPanel({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const t = setTimeout(() => inputRef.current?.focus(), 250);
    return () => clearTimeout(t);
  }, []);
  const setOpen = (v: boolean) => !v && onClose();

  const results = useMemo(
    () =>
      q.trim().length < 2
        ? []
        : filterAndSortProducts(products, { query: q, categories: [], sizes: [], colors: [], priceRange: PRICE_BOUNDS, availability: "all", sort: "popular" }).slice(0, 6),
    [q],
  );

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!q.trim()) return;
    setOpen(false);
    router.push(`/shop?q=${encodeURIComponent(q.trim())}`);
  };

  return (
        <>
          <motion.div
            className="fixed inset-0 z-[60] bg-ink/40 backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setOpen(false)}
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Search products"
            className="fixed inset-x-0 top-0 z-[61] max-h-[92dvh] overflow-y-auto bg-ivory"
            initial={{ y: "-100%" }}
            animate={{ y: 0 }}
            exit={{ y: "-100%" }}
            transition={{ duration: 0.65, ease: [0.76, 0, 0.24, 1] }}
          >
            <div className="container-luxe py-6 sm:py-10">
              <div className="flex items-center justify-between">
                <p className="eyebrow text-taupe">Search the collection</p>
                <button onClick={() => setOpen(false)} aria-label="Close search" className="inline-flex size-10 items-center justify-center rounded-full hover:bg-ink/5">
                  <X className="size-5 stroke-[1.4]" />
                </button>
              </div>
              <form onSubmit={submit} className="mt-4 flex items-center gap-4 border-b border-ink/20 pb-3 focus-within:border-ink">
                <Search className="size-6 shrink-0 stroke-[1.2] text-taupe" />
                <input
                  ref={inputRef}
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Kalamkari, maxi, linen…"
                  className="w-full bg-transparent font-display text-3xl text-ink outline-none placeholder:text-taupe/60 sm:text-5xl"
                  aria-label="Search"
                />
                <button type="submit" aria-label="See all results" className="inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-ink text-ivory transition-transform hover:scale-105">
                  <ArrowRight className="size-4" />
                </button>
              </form>

              {q.trim().length < 2 ? (
                <div className="mt-8">
                  <p className="eyebrow mb-4 text-taupe">Popular searches</p>
                  <div className="flex flex-wrap gap-2">
                    {SUGGESTIONS.map((s, i) => (
                      <motion.button
                        key={s}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.2 + i * 0.04 }}
                        onClick={() => setQ(s)}
                        className="rounded-full border border-ink/15 px-4 py-2 text-sm text-ink/80 transition-colors hover:border-ink hover:bg-ink hover:text-ivory"
                      >
                        {s}
                      </motion.button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="mt-8">
                  <p className="eyebrow mb-5 text-taupe">
                    {results.length ? `${results.length} ${results.length === 1 ? "piece" : "pieces"} found` : "No pieces match — try another word"}
                  </p>
                  <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
                    {results.map((p, i) => (
                      <motion.div key={p.id} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05, ease: EASE }}>
                        <Link href={`/product/${p.slug}`} className="group block" onClick={() => setOpen(false)}>
                          <div className="relative aspect-[3/4] overflow-hidden bg-sand">
                            <Image src={p.images[0].src} alt={p.images[0].alt} fill sizes="200px" className="object-cover transition-transform duration-700 group-hover:scale-105" />
                          </div>
                          <p className="mt-2 line-clamp-1 text-sm">{p.name}</p>
                          <p className="text-sm text-taupe">{formatPrice(p.salePrice ?? p.price)}</p>
                        </Link>
                      </motion.div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        </>
  );
}

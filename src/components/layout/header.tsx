"use client";

import { AnimatePresence, motion, useMotionValueEvent, useScroll } from "motion/react";
import { ChevronDown, Heart, Menu, Search, ShoppingBag, User } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useCatalog, useSite } from "@/cms/client/site-context";
import type { NavItem } from "@/cms/schema";
import { cn, newTab } from "@/lib/utils";
import { useCart } from "@/stores/cart";
import { useUI } from "@/stores/ui";
import { useWishlist } from "@/stores/wishlist";
import { EASE } from "../motion/reveal";
import { Logo } from "./logo";

export function AnnouncementBar() {
  const bar = useSite().header.announcementBar;
  const messages = bar.messages;
  const [i, setI] = useState(0);
  useEffect(() => {
    if (messages.length < 2) return;
    const t = setInterval(() => setI((v) => (v + 1) % messages.length), bar.rotateSeconds * 1000);
    return () => clearInterval(t);
  }, [messages.length, bar.rotateSeconds]);
  if (!bar.enabled || !messages.length) return null;
  const msg = messages[i % messages.length];
  const style = { background: bar.background || undefined, color: bar.textColor || undefined };
  return (
    <aside aria-label="Announcement" className="relative z-50 flex h-9 items-center justify-center overflow-hidden bg-olive px-4 text-ivory" style={style}>
      <AnimatePresence mode="wait" initial={false}>
        <motion.p key={msg.id} initial={{ y: 14, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -14, opacity: 0 }} transition={{ duration: 0.55, ease: EASE }} className="line-clamp-2 text-center text-[11px] leading-[15px] tracking-[0.08em] text-balance uppercase sm:tracking-[0.22em]">
          {msg.href ? (
            <Link href={msg.href} {...newTab(msg.href)} className="underline-offset-4 hover:underline">
              {msg.text}
            </Link>
          ) : (
            msg.text
          )}
        </motion.p>
      </AnimatePresence>
    </aside>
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
  "relative inline-flex h-11 w-11 max-[359px]:w-9 items-center justify-center rounded-full transition-colors duration-300 hover:bg-current/5 [&_svg]:size-[19px] [&_svg]:stroke-[1.4]";

function NavLinkItem({ item, open, onOpen, onClose }: { item: NavItem; open: string | null; onOpen: (id: string) => void; onClose: () => void }) {
  const pathname = usePathname();
  if (item.type === "link") {
    return (
      <Link
        href={item.href || "/"}
        {...(item.external ? { target: "_blank", rel: "noreferrer" } : newTab(item.href))}
        className="nav-link link-underline py-2"
        aria-current={pathname === item.href ? "page" : undefined}
        onMouseEnter={onClose}
      >
        {item.label}
      </Link>
    );
  }
  const isOpen = open === item.id;
  return (
    <div className="relative" onMouseEnter={() => onOpen(item.id)}>
      <button
        className={cn("nav-link link-underline inline-flex items-center gap-1 py-2", isOpen && "[background-size:100%_1px]")}
        onFocus={() => onOpen(item.id)}
        onClick={() => (isOpen ? onClose() : onOpen(item.id))}
        aria-expanded={isOpen}
        aria-controls={`nav-${item.id}`}
      >
        {item.label}
        <ChevronDown className={cn("size-3 transition-transform", isOpen && "rotate-180")} />
      </button>
      {item.type === "dropdown" && (
        <AnimatePresence>
          {isOpen && (
            <motion.ul
              id={`nav-${item.id}`}
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.25, ease: EASE }}
              className="absolute top-full left-0 z-50 mt-2 min-w-56 border border-ink/10 bg-paper py-2 text-ink shadow-[0_20px_50px_-20px_rgba(22,21,19,0.35)]"
            >
              {item.children
                .filter((c) => c.visible)
                .map((c) => (
                  <li key={c.id}>
                    <Link href={c.href} {...newTab(c.href)} className="flex min-h-10 items-center px-4 text-sm hover:bg-sand">
                      {c.label}
                    </Link>
                  </li>
                ))}
            </motion.ul>
          )}
        </AnimatePresence>
      )}
    </div>
  );
}

export function Header() {
  const site = useSite();
  const catalog = useCatalog();
  const h = site.header;
  const pathname = usePathname();
  const hydrated = useUI((s) => s.hydrated);
  const setCartOpen = useUI((s) => s.setCartOpen);
  const setSearchOpen = useUI((s) => s.setSearchOpen);
  const setMenuOpen = useUI((s) => s.setMenuOpen);
  const cartCount = useCart((s) => s.items.reduce((n, i) => n + i.quantity, 0));
  const wishCount = useWishlist((s) => s.ids.length);
  const [hidden, setHidden] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const { scrollY } = useScroll();

  useMotionValueEvent(scrollY, "change", (y) => {
    const prev = scrollY.getPrevious() ?? 0;
    setScrolled(y > 24);
    setHidden(h.sticky && h.hideOnScroll && y > 260 && y > prev && !open);
  });

  const [prevPath, setPrevPath] = useState(pathname);
  if (prevPath !== pathname) {
    setPrevPath(pathname);
    setOpen(null);
  }

  const nav = h.navigation.filter((n) => n.visible);
  const mega = nav.find((n) => n.id === open && n.type === "mega");
  const megaCollections = mega ? catalog.collections.filter((c) => (mega.megaCollections.length ? mega.megaCollections.includes(c.slug) : true)).slice(0, 3) : [];
  const custom = { background: h.background || undefined, color: h.textColor || undefined };
  const logoLeft = h.layout === "logo-left";

  const navEl = (
    <nav aria-label="Primary" className={cn("hidden items-center gap-7 whitespace-nowrap xl:flex", logoLeft && h.navAlignment === "center" && "justify-center", logoLeft && h.navAlignment === "right" && "justify-end")}>
      {nav.map((item) => (
        <NavLinkItem key={item.id} item={item} open={open} onOpen={setOpen} onClose={() => setOpen(null)} />
      ))}
    </nav>
  );

  const logoEl = (
    <>
      <Logo src={h.logo} alt={h.logoAlt} width={h.logoWidthDesktop} className="hidden xl:inline-flex" priority />
      <Logo src={h.mobileLogo || h.logo} alt={h.logoAlt} width={h.logoWidthMobile} className="xl:hidden" priority />
    </>
  );

  return (
    <motion.header
      className={cn(
        "top-0 z-40 text-ink transition-[background-color,box-shadow,border-color] duration-500",
        h.sticky ? "sticky" : "relative",
        scrolled || open ? "border-b border-ink/8 bg-ivory/90 shadow-[0_8px_30px_-20px_rgba(22,21,19,0.25)] backdrop-blur-xl" : "border-b border-transparent bg-ivory",
      )}
      style={custom}
      animate={{ y: hidden ? "-100%" : "0%" }}
      transition={{ duration: 0.45, ease: EASE }}
      onMouseLeave={() => setOpen(null)}
    >
      <div className={cn("container-luxe grid h-[var(--header-h)] items-center gap-2 sm:gap-4", logoLeft ? "grid-cols-[auto_1fr_auto]" : "grid-cols-[1fr_auto_1fr]")}>
        {/* left */}
        <div className="-ml-2 flex items-center sm:ml-0 sm:gap-1">
          <button className={cn(iconBtn, "xl:hidden")} aria-label="Open menu" aria-haspopup="dialog" onClick={() => setMenuOpen(true)}>
            <Menu />
          </button>
          {h.icons.search && (
            <button className={cn(iconBtn, "xl:hidden")} aria-label="Search" onClick={() => setSearchOpen(true)}>
              <Search />
            </button>
          )}
          {logoLeft ? <div className="ml-1 xl:ml-0">{logoEl}</div> : navEl}
        </div>

        {/* center */}
        {logoLeft ? <div className="min-w-0">{navEl}</div> : <div className="flex justify-center">{logoEl}</div>}

        {/* right */}
        <div className="-mr-2 flex items-center justify-end sm:mr-0 sm:gap-1">
          {h.icons.search && (
            <button className={cn(iconBtn, "hidden xl:inline-flex")} aria-label="Search" onClick={() => setSearchOpen(true)}>
              <Search />
            </button>
          )}
          {h.icons.account && (
            <Link href="/account" className={cn(iconBtn, "hidden sm:inline-flex")} aria-label="Account">
              <User />
            </Link>
          )}
          {h.icons.wishlist && (
            <Link href="/wishlist" className={iconBtn} aria-label={`Wishlist, ${wishCount} ${wishCount === 1 ? "item" : "items"}`}>
              <Heart />
              {hydrated && <CountBadge count={wishCount} />}
            </Link>
          )}
          {h.icons.cart && (
            <button className={iconBtn} aria-label={`Shopping bag, ${cartCount} ${cartCount === 1 ? "item" : "items"}`} onClick={() => setCartOpen(true)}>
              <ShoppingBag />
              {hydrated && <CountBadge count={cartCount} />}
            </button>
          )}
        </div>
      </div>

      {/* mega menu */}
      <AnimatePresence>
        {mega && (
          <motion.div
            id={`nav-${mega.id}`}
            initial={{ opacity: 0, clipPath: "inset(0 0 100% 0)" }}
            animate={{ opacity: 1, clipPath: "inset(0 0 0% 0)" }}
            exit={{ opacity: 0, clipPath: "inset(0 0 100% 0)" }}
            transition={{ duration: 0.5, ease: EASE }}
            className="absolute inset-x-0 top-full hidden border-b border-ink/8 bg-ivory/95 text-ink backdrop-blur-xl xl:block"
          >
            <div className="container-luxe grid grid-cols-12 gap-10 py-12">
              <div className="col-span-3">
                <p className="eyebrow mb-6 text-taupe">Categories</p>
                <ul className="space-y-3.5">
                  {catalog.categories.map((c, i) => (
                    <motion.li key={c.slug} initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.06 + i * 0.04, ease: EASE }}>
                      <Link href={`/shop?category=${c.slug}`} className="font-display text-[1.7rem] leading-none text-ink transition-colors hover:text-olive">
                        {c.name}
                      </Link>
                    </motion.li>
                  ))}
                  <li>
                    <Link href={mega.href || "/shop"} className="eyebrow link-underline mt-4 inline-block text-olive">
                      Shop all
                    </Link>
                  </li>
                </ul>
              </div>
              <div className="col-span-2">
                <p className="eyebrow mb-6 text-taupe">Discover</p>
                <ul className="space-y-3 text-sm text-ink/80">
                  {mega.children
                    .filter((c) => c.visible)
                    .map((c) => (
                      <li key={c.id}>
                        <Link className="link-underline" href={c.href}>
                          {c.label}
                        </Link>
                      </li>
                    ))}
                </ul>
              </div>
              <div className="col-span-7 grid grid-cols-3 gap-5">
                {megaCollections.map((c, i) => (
                  <motion.div key={c.slug} initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 + i * 0.07, duration: 0.6, ease: EASE }}>
                    <Link href={`/collections/${c.slug}`} className="group block">
                      <div className="relative aspect-[4/5] overflow-hidden bg-sand">
                        {c.image && <Image src={c.image} alt={c.name} fill sizes="260px" className="object-cover transition-transform duration-[1.4s] ease-[var(--ease-luxe)] group-hover:scale-105" />}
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

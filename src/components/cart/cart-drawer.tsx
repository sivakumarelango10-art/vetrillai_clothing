"use client";

import { AnimatePresence, motion } from "motion/react";
import { ShoppingBag, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { products } from "@/data/products";
import { formatPrice } from "@/lib/format";
import { computeTotals } from "@/lib/pricing";
import { useCart } from "@/stores/cart";
import { useUI } from "@/stores/ui";
import { LuxeLink } from "../shared/luxe-button";
import { CartLine, FreeShippingMeter } from "./cart-parts";

export function CartDrawer() {
  const open = useUI((s) => s.cartOpen);
  const setOpen = useUI((s) => s.setCartOpen);
  const items = useCart((s) => s.items);
  const coupon = useCart((s) => s.coupon);
  const pathname = usePathname();
  const totals = computeTotals(items, coupon);
  const close = () => setOpen(false);

  useEffect(() => setOpen(false), [pathname, setOpen]);
  useEffect(() => {
    if (!open) return;
    const prev = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    const fn = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", fn);
    return () => {
      document.documentElement.style.overflow = prev;
      window.removeEventListener("keydown", fn);
    };
  }, [open, setOpen]);

  const suggestions = products.filter((p) => p.isBestseller && !items.some((i) => i.productId === p.id)).slice(0, 2);

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div className="fixed inset-0 z-[60] bg-ink/45 backdrop-blur-[3px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.4 }} onClick={close} />
          <motion.aside
            role="dialog"
            aria-modal="true"
            aria-label="Shopping bag"
            className="fixed inset-y-0 right-0 z-[61] flex w-full max-w-[460px] flex-col bg-ivory shadow-[-30px_0_80px_-30px_rgba(0,0,0,0.35)]"
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ duration: 0.7, ease: [0.76, 0, 0.24, 1] }}
          >
            <div className="flex items-center justify-between border-b border-ink/8 px-6 py-5">
              <div className="flex items-baseline gap-3">
                <h2 className="font-display text-2xl">Your Bag</h2>
                <span className="eyebrow text-taupe">{totals.itemCount} {totals.itemCount === 1 ? "item" : "items"}</span>
              </div>
              <button onClick={close} aria-label="Close bag" className="inline-flex size-10 items-center justify-center rounded-full transition-transform duration-500 hover:rotate-90 hover:bg-ink/5">
                <X className="size-5 stroke-[1.4]" />
              </button>
            </div>

            {items.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center px-8 text-center">
                <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 0.3 }} className="flex size-20 items-center justify-center rounded-full bg-sand">
                  <ShoppingBag className="size-7 stroke-[1.2] text-olive" />
                </motion.div>
                <p className="mt-6 font-display text-3xl">Your bag is empty</p>
                <p className="mt-2 max-w-xs text-sm text-taupe">Every story begins with a single piece. Discover what&apos;s new this week.</p>
                <LuxeLink href="/shop" className="mt-8" onClick={close}>
                  Explore the collection
                </LuxeLink>
                {suggestions.length > 0 && (
                  <div className="mt-12 w-full text-left">
                    <p className="eyebrow mb-4 text-taupe">Most loved</p>
                    <div className="grid grid-cols-2 gap-3">
                      {suggestions.map((p) => (
                        <Link key={p.id} href={`/product/${p.slug}`} onClick={close} className="group">
                          <div className="relative aspect-[3/4] overflow-hidden bg-sand">
                            <Image src={p.images[0].src} alt={p.images[0].alt} fill sizes="200px" className="object-cover transition-transform duration-700 group-hover:scale-105" />
                          </div>
                          <p className="mt-2 line-clamp-1 text-sm">{p.name}</p>
                          <p className="text-xs text-taupe">{formatPrice(p.salePrice ?? p.price)}</p>
                        </Link>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <>
                <div className="border-b border-ink/8 px-6 py-4">
                  <FreeShippingMeter subtotal={totals.subtotal} />
                </div>
                <ul className="flex-1 overflow-y-auto px-6">
                  <AnimatePresence initial={false}>
                    {items.map((item) => (
                      <CartLine key={item.key} item={item} compact onNavigate={close} />
                    ))}
                  </AnimatePresence>
                </ul>
                <div className="border-t border-ink/8 bg-paper px-6 pt-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
                  <dl className="space-y-1.5 text-sm">
                    <div className="flex justify-between">
                      <dt className="text-taupe">Subtotal</dt>
                      <dd className="tabular-nums">{formatPrice(totals.subtotal)}</dd>
                    </div>
                    {totals.savings > 0 && (
                      <div className="flex justify-between text-olive">
                        <dt>You save</dt>
                        <dd className="tabular-nums">−{formatPrice(totals.savings)}</dd>
                      </div>
                    )}
                    <div className="flex justify-between">
                      <dt className="text-taupe">Shipping</dt>
                      <dd>{totals.shipping === 0 ? "Complimentary" : formatPrice(totals.shipping)}</dd>
                    </div>
                  </dl>
                  <p className="mt-2 text-[11px] text-taupe">Taxes included. Coupons can be applied at checkout.</p>
                  <div className="mt-4 grid grid-cols-2 gap-3">
                    <LuxeLink href="/cart" variant="outline" onClick={close}>
                      View bag
                    </LuxeLink>
                    <LuxeLink href="/checkout" onClick={close}>
                      Checkout
                    </LuxeLink>
                  </div>
                </div>
              </>
            )}
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}

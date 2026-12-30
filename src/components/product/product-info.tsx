"use client";

import { AnimatePresence, motion } from "motion/react";
import { Ban, Check, ChevronDown, Leaf, MapPin, Package, Share2, ShieldCheck, Star, Truck } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { useBadges, useCatalog, useSettings } from "@/cms/client/site-context";
import { availableFor, categoryName, sortSizes } from "@/cms/catalog";
import { RETURN_POLICY } from "@/constants/site";
import { countOf } from "@/lib/format";
import { cn } from "@/lib/utils";
import { limitText, orderable } from "@/lib/quantity";
import { lineKey, useCart } from "@/stores/cart";
import { useUI } from "@/stores/ui";
import { useRecentlyViewed } from "@/stores/wishlist";
import type { Product, Size } from "@/types";
import { EASE } from "../motion/reveal";
import { Instagram } from "../shared/icons";
import { LuxeButton } from "../shared/luxe-button";
import { QuantityStepper } from "../shared/quantity-stepper";
import { ReturnPolicy } from "../shared/return-policy";
import { NotifyMe } from "./notify-me";
import { Price, ProductBadges, StockLabel, WishlistButton } from "./product-bits";
import { SizeGuide } from "./size-guide";

function Disclosure({ title, children, defaultOpen = false }: { title: string; children: React.ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border-b border-ink/10">
      <button onClick={() => setOpen((v) => !v)} aria-expanded={open} className="flex w-full items-center justify-between py-5 text-left">
        <span className="text-[13px] font-semibold tracking-[0.04em] uppercase">{title}</span>
        <motion.span animate={{ rotate: open ? 180 : 0 }} transition={{ duration: 0.4 }}>
          <ChevronDown className="size-4 text-taupe" />
        </motion.span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.5, ease: EASE }} className="overflow-hidden">
            <div className="pb-6 text-sm leading-relaxed text-ink/75">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function PincodeCheck({ dispatchText }: { dispatchText: string }) {
  const [pin, setPin] = useState("");
  const [state, setState] = useState<"idle" | "ok" | "error">("idle");
  const check = (e: React.FormEvent) => {
    e.preventDefault();
    setState(/^[1-9][0-9]{5}$/.test(pin) ? "ok" : "error");
  };
  return (
    <form onSubmit={check} className="mt-1">
      <div className="flex items-center gap-3 border-b border-ink/20 focus-within:border-ink">
        <MapPin className="size-4 text-taupe" />
        <input
          inputMode="numeric"
          maxLength={6}
          value={pin}
          onChange={(e) => {
            setPin(e.target.value.replace(/\D/g, ""));
            setState("idle");
          }}
          placeholder="Enter PIN code"
          aria-label="PIN code"
          className="h-11 w-full bg-transparent text-sm outline-none placeholder:text-taupe"
        />
        <button type="submit" className="eyebrow min-h-11 shrink-0 px-2 text-ink">
          Check
        </button>
      </div>
      <AnimatePresence mode="wait">
        {state === "ok" && (
          <motion.p key="ok" initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} className="mt-2 text-xs text-olive">
            We ship across India. {dispatchText}, then the courier&apos;s transit time to {pin}.
          </motion.p>
        )}
        {state === "error" && (
          <motion.p key="err" initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} className="mt-2 text-xs text-destructive" role="alert">
            Please enter a valid 6-digit PIN code.
          </motion.p>
        )}
      </AnimatePresence>
    </form>
  );
}

export function ProductInfo({ product }: { product: Product }) {
  const catalog = useCatalog();
  const commerce = useSettings().commerce;
  const dispatchText = commerce.dispatchText;
  const router = useRouter();
  const addItem = useCart((s) => s.addItem);
  const setCartOpen = useUI((s) => s.setCartOpen);
  const pushRecent = useRecentlyViewed((s) => s.push);
  const hydrated = useUI((s) => s.hydrated);
  const [size, setSize] = useState<Size | null>(null);
  const [color, setColor] = useState(product.colors[0]?.name ?? "");
  const [qty, setQty] = useState(1);
  const [sizeError, setSizeError] = useState(false);
  const [added, setAdded] = useState(false);
  const [stickyVisible, setStickyVisible] = useState(false);
  const ctaRef = useRef<HTMLDivElement>(null);
  const lowStock = useBadges().lowStockThreshold;
  const soldOut = product.stockStatus === "out_of_stock";
  const colorName = color || "Default";
  const left = size ? availableFor(product, size, colorName) : null;
  // Pieces of this size that are in the bag already count too: together they can't be more than there are.
  const inBag = useCart((s) => (hydrated && size ? (s.items.find((i) => i.key === lineKey(product.id, size, colorName))?.quantity ?? 0) : 0));
  const canAdd = left === null ? 1 : orderable(left) - inBag;
  const quantity = Math.max(1, Math.min(qty, canAdd));
  const limit = left === null ? "Choose a size first." : `${limitText(left)}${inBag ? ` ${inBag === orderable(left) ? "They're" : `${inBag} of them ${inBag === 1 ? "is" : "are"}`} already in your bag.` : ""}`;

  useEffect(() => {
    if (hydrated) pushRecent(product.slug);
  }, [hydrated, product.slug, pushRecent]);

  // Mobile sticky bar: visible once the main CTA scrolls away, hidden again near the footer
  // so it never covers footer links.
  useEffect(() => {
    const el = ctaRef.current;
    const footer = document.querySelector("footer");
    if (!el) return;
    let pastCta = false;
    let nearFooter = false;
    const sync = () => setStickyVisible(pastCta && !nearFooter);
    // The area reaches far below the screen, so only "above the screen" counts as outside. A jump past the buttons is noticed too.
    const io = new IntersectionObserver(
      ([e]) => {
        pastCta = !e.isIntersecting;
        sync();
      },
      { rootMargin: "0px 0px 100000px 0px" },
    );
    const fo = new IntersectionObserver(([e]) => {
      nearFooter = e.isIntersecting;
      sync();
    });
    io.observe(el);
    if (footer) fo.observe(footer);
    return () => {
      io.disconnect();
      fo.disconnect();
    };
  }, []);

  const requireSize = () => {
    if (size && left) return true;
    setSizeError(true);
    ctaRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    toast.error(size ? "That size just sold out. Please choose another." : "Please select a size");
    return false;
  };

  const add = () => {
    if (!requireSize() || !size) return;
    const count = addItem(product, { size, color, quantity });
    if (!count) return void toast.error("Your bag already has every piece we have in this size");
    setAdded(true);
    setTimeout(() => setAdded(false), 1800);
    toast.success("Added to your bag", {
      description: `${product.name} · Size ${size} · Qty ${count}`,
      action: { label: "View bag", onClick: () => setCartOpen(true) },
    });
  };

  const buyNow = () => {
    if (!requireSize() || !size) return;
    // Pressing it again (after going back from the sign-in page, say) doesn't add the same pieces twice.
    if (!inBag) addItem(product, { size, color, quantity });
    else if (inBag < quantity) useCart.getState().updateQuantity(lineKey(product.id, size, colorName), quantity, left ?? 0);
    router.push("/checkout");
  };

  const share = async () => {
    const url = window.location.href;
    try {
      if (navigator.share) await navigator.share({ title: product.name, url });
      else {
        await navigator.clipboard.writeText(url);
        toast("Link copied to clipboard");
      }
    } catch {
      /* user dismissed share sheet */
    }
  };

  return (
    <div>
      <div>
        <div className="flex items-center justify-between gap-4">
          <p className="eyebrow text-olive">{categoryName(catalog, product.category)}</p>
          <button onClick={share} aria-label="Share this product" className="-mr-2 inline-flex size-11 items-center justify-center rounded-full text-ink/70 hover:bg-ink/5">
            <Share2 className="size-4" />
          </button>
        </div>
        <ProductBadges product={product} max={3} placement="inline" className="mt-3 flex-row flex-wrap" />
        <h1 className="mt-3 font-display text-[2.1rem] leading-[1.06] font-medium min-[400px]:text-[2.35rem] sm:text-[2.75rem]">{product.name}</h1>
        <p className="mt-2 text-[15px] text-taupe">{product.subtitle}</p>
        <a href="#reviews" className="mt-2 inline-flex min-h-11 items-center gap-2 text-sm">
          <span className={cn("flex", !product.reviewCount && "hidden")}>
            {Array.from({ length: 5 }).map((_, i) => (
              <Star key={i} className={cn("size-3.5", i < Math.round(product.rating) ? "fill-ink stroke-ink" : "stroke-ink/30")} />
            ))}
          </span>
          <span className="link-underline text-ink/70">
            {product.reviewCount > 0 ? `${product.rating.toFixed(1)} · ${countOf(product.reviewCount, "review")}` : "No reviews yet"}
          </span>
        </a>
        <Price price={product.price} salePrice={product.salePrice} size="lg" className="mt-6" />
        <p className="mt-2 text-[12px] text-taupe">MRP inclusive of all taxes · Free shipping above ₹{commerce.freeShippingThreshold.toLocaleString("en-IN")}</p>
      </div>

      <div className="mt-8 space-y-7">
        {/* colour */}
        <div className={cn(!product.colors.length && "hidden")}>
          <p className="mb-3 text-[13px] font-semibold">
            Colour: <span className="font-normal text-ink/75">{color}</span>
          </p>
          <div className="flex gap-3">
            {product.colors.map((c) => (
              <button key={c.name} type="button" onClick={() => setColor(c.name)} aria-label={c.name} aria-pressed={color === c.name} className={cn("size-9 rounded-full ring-offset-[3px] touch:size-11 ring-offset-ivory transition-all", color === c.name ? "ring-1 ring-ink" : "ring-1 ring-ink/15")} style={{ background: c.hex }} />
            ))}
          </div>
        </div>

        {/* size */}
        <div>
          <div className="mb-3 flex items-center justify-between">
            <p className="text-[13px] font-semibold">
              Size: <span className="font-normal text-ink/75">{size ?? "Select a size"}</span>
            </p>
            <SizeGuide highlight={size ?? undefined} />
          </div>
          <motion.div className={cn("grid gap-2", product.sizes.some((s) => s.length > 4) ? "grid-cols-3" : "grid-cols-6")} animate={sizeError ? { x: [0, -8, 8, -5, 5, 0] } : { x: 0 }} transition={{ duration: 0.45 }}>
            {sortSizes(product.sizes).map((s) => {
              const pieces = availableFor(product, s, colorName);
              const available = pieces > 0;
              const on = size === s;
              return (
                <div key={s} className="min-w-0 text-center">
                  <button
                    type="button"
                    disabled={!available}
                    onClick={() => {
                      setSize(s);
                      setSizeError(false);
                    }}
                    aria-pressed={on}
                    aria-label={`Size ${s}${available ? "" : " (out of stock)"}`}
                    className={cn(
                      "relative h-12 w-full overflow-hidden border text-sm transition-colors duration-300",
                      on ? "border-ink text-ivory" : "border-ink/15 hover:border-ink",
                      !available && "cursor-not-allowed text-ink/25 hover:border-ink/15",
                      sizeError && !on && available && "border-destructive/50",
                    )}
                  >
                    {on && <motion.span layoutId={`size-${product.id}`} className="absolute inset-0 -z-0 bg-ink" transition={{ type: "spring", stiffness: 400, damping: 32 }} />}
                    <span className="relative">{s}</span>
                    {!available && <span aria-hidden className="absolute top-1/2 left-1/2 h-px w-[140%] -translate-x-1/2 -translate-y-1/2 -rotate-[28deg] bg-ink/20" />}
                  </button>
                  {(!available || (product.variants.length > 0 && pieces < lowStock)) && <p className={cn("mt-1 text-[11px] leading-tight", available ? "text-clay" : "text-taupe")}>{available ? `${pieces} left` : "Out of stock"}</p>}
                </div>
              );
            })}
          </motion.div>
          <p className="mt-2 text-xs text-taupe">Model is 5&apos;4&quot; and wears size S.</p>
        </div>

        <StockLabel product={product} chosen={size && left !== null ? { size, left } : undefined} />

        {/* actions */}
        <div ref={ctaRef} className="space-y-3">
          <div className="flex gap-3">
            <QuantityStepper value={quantity} onChange={setQty} available={canAdd} message={limit} disabled={soldOut || left === 0} />
            <LuxeButton className="flex-1" size="md" onClick={add} disabled={soldOut} aria-live="polite">
              <AnimatePresence mode="wait" initial={false}>
                {added ? (
                  <motion.span key="added" className="inline-flex items-center gap-2" initial={{ y: 14, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -14, opacity: 0 }}>
                    <Check /> Added
                  </motion.span>
                ) : (
                  <motion.span key="add" initial={{ y: 14, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -14, opacity: 0 }}>
                    {soldOut ? "Out of stock" : "Add to bag"}
                  </motion.span>
                )}
              </AnimatePresence>
            </LuxeButton>
          </div>
          <p role="status" className="text-xs text-taupe empty:hidden">
            {!soldOut && (left === null ? "Choose a size to see how many pieces you can order." : left > 0 && quantity >= canAdd && limit)}
          </p>
          <div className="flex gap-3">
            <LuxeButton variant="olive" className="flex-1" onClick={buyNow} disabled={soldOut}>
              Buy it now
            </LuxeButton>
            <WishlistButton product={product} variant="inline" />
          </div>
          {soldOut && (
            <NotifyMe product={product} full />
          )}
        </div>

        {/* delivery */}
        <div className="grid grid-cols-3 gap-2 border-y border-ink/10 py-5 text-center text-[11px] text-ink/75">
          <div className="flex flex-col items-center gap-2">
            <Truck className="size-5 stroke-[1.2] text-olive" /> Free shipping over ₹{commerce.freeShippingThreshold.toLocaleString("en-IN")}
          </div>
          <div className="flex flex-col items-center gap-2">
            <Package className="size-5 stroke-[1.2] text-olive" /> {dispatchText}
          </div>
          <div className="flex flex-col items-center gap-2">
            <ShieldCheck className="size-5 stroke-[1.2] text-olive" /> Secure checkout
          </div>
          <ReturnPolicy className="col-span-3 mt-2 justify-center text-[13px]" />
        </div>

        <div>
          <p className="eyebrow mb-2">Delivery</p>
          <PincodeCheck dispatchText={dispatchText} />
        </div>

        <div>
          <Disclosure title="Description" defaultOpen>
            <p>{product.description}</p>
            <ul className="mt-4 space-y-1.5">
              {product.highlights.map((h) => (
                <li key={h} className="flex gap-2.5">
                  <Leaf className="mt-0.5 size-3.5 shrink-0 text-olive" /> {h}
                </li>
              ))}
            </ul>
          </Disclosure>
          <Disclosure title="Specifications">
            <dl className="grid grid-cols-2 gap-x-6 gap-y-3">
              {Object.entries(product.specs).map(([k, v]) => (
                <div key={k}>
                  <dt className="text-xs text-taupe">{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
          </Disclosure>
          <Disclosure title="Fabric & care">
            <ul className="space-y-1.5">
              {product.care.map((c) => (
                <li key={c}>— {c}</li>
              ))}
            </ul>
          </Disclosure>
          <Disclosure title="Shipping, exchanges & returns">
            <p className="flex gap-2.5">
              <Truck className="mt-0.5 size-4 shrink-0 text-olive" /> {dispatchText}. Complimentary shipping on orders above ₹{commerce.freeShippingThreshold.toLocaleString("en-IN")}; ₹{commerce.shippingFee.toLocaleString("en-IN")} below.
            </p>
            <p className="mt-3 flex gap-2.5">
              <Ban className="mt-0.5 size-4 shrink-0 text-olive" /> {RETURN_POLICY}. If your parcel arrives damaged or with the wrong item, write to us within 48 hours with an unboxing video.
            </p>
          </Disclosure>
        </div>

        {product.instagramUrl && (
          <a href={product.instagramUrl} target="_blank" rel="noreferrer" className="eyebrow link-underline inline-flex min-h-11 items-center gap-2 text-[11px] text-ink/70">
            <Instagram className="size-4" /> See this piece on Instagram
          </a>
        )}
      </div>

      {/* sticky mobile bar */}
      <AnimatePresence>
        {stickyVisible && !soldOut && (
          <motion.div
            initial={{ y: "110%" }}
            animate={{ y: 0 }}
            exit={{ y: "110%" }}
            transition={{ duration: 0.5, ease: EASE }}
            data-bottom-bar
            className="fixed inset-x-0 bottom-0 z-40 border-t border-ink/10 bg-ivory/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-lg lg:hidden"
          >
            <div className="flex items-center gap-3">
              <div className="min-w-0 flex-1">
                <p className="truncate font-display text-[1.05rem] leading-tight font-medium">{product.name}</p>
                <Price price={product.price} salePrice={product.salePrice} size="sm" />
              </div>
              <LuxeButton size="sm" onClick={add} className="h-12 shrink-0 px-5">
                {size ? `Add · ${size}` : "Select size"}
              </LuxeButton>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

"use client";

import { AnimatePresence, motion } from "motion/react";
import { Heart } from "lucide-react";
import { toast } from "sonner";
import { formatPrice } from "@/lib/format";
import { discountPercent, lowStockBadge, resolveBadges } from "@/cms/catalog";
import { useBadges, useSettings } from "@/cms/client/site-context";
import { cn } from "@/lib/utils";
import { useUI } from "@/stores/ui";
import { useWishlist } from "@/stores/wishlist";
import type { Product } from "@/types";

/* ------------------------------------------------------------------
   Pricing — selling price first, original struck through, saving in %.
------------------------------------------------------------------- */
export function Price({ price, salePrice, className, size = "md" }: { price: number; salePrice?: number; className?: string; size?: "sm" | "md" | "lg" }) {
  const off = discountPercent(price, salePrice);
  const selling = off ? salePrice! : price;
  const main = size === "lg" ? "text-[1.6rem] leading-none" : size === "sm" ? "text-[13px]" : "text-[15px]";
  return (
    <p className={cn("price flex flex-wrap items-baseline gap-x-2 gap-y-0.5", className)}>
      <span className={cn(main, "text-ink")}>
        <span className="sr-only">{off ? "Sale price " : "Price "}</span>
        {formatPrice(selling)}
      </span>
      {off > 0 && (
        <>
          <span className={cn("font-medium text-taupe line-through decoration-taupe/70", size === "lg" ? "text-[1.05rem]" : "text-[13px]")}>
            <span className="sr-only">Original price </span>
            {formatPrice(price)}
          </span>
          <span className={cn("font-bold text-clay uppercase", size === "lg" ? "text-[13px] tracking-[0.08em]" : "text-[11.5px] tracking-[0.06em]")}>{off}% off</span>
        </>
      )}
    </p>
  );
}

/* ------------------------------------------------------------------
   Badge system
   Priority: Out of stock › Sale › Limited edition › Exclusive ›
             New arrival › Trending › Bestseller. Max two on a card.
------------------------------------------------------------------- */
export function ProductBadges({ product, className, max, placement = "card" }: { product: Product; className?: string; max?: number; placement?: "card" | "inline" }) {
  const settings = useBadges();
  const badges = resolveBadges(product, settings).slice(0, max ?? settings.maxOnCard);
  if (!badges.length) return null;
  const pos =
    placement === "inline"
      ? ""
      : settings.position === "top-right"
        ? "absolute top-2.5 right-14 items-end sm:top-3"
        : settings.position === "bottom-left"
          ? "absolute bottom-14 left-2.5 sm:left-3"
          : "absolute top-2 right-[3.25rem] left-2 sm:top-3 sm:right-14 sm:left-3";
  return (
    <ul className={cn("pointer-events-none flex flex-col items-start gap-1", pos, className)} aria-label="Product labels">
      {badges.map((b) => (
        <li
          key={b.kind}
          className={cn("px-2 py-[5px] text-[11px] leading-none font-bold tracking-[0.1em] uppercase max-sm:px-1.5 max-sm:tracking-[0.02em] shadow-[0_1px_2px_rgba(0,0,0,0.06)]", settings.shape === "pill" && "rounded-full px-2.5")}
          style={{ background: b.bg, color: b.fg }}
        >
          {b.label}
        </li>
      ))}
    </ul>
  );
}

/** Low-stock strip shown along the bottom of a product image. */
export function LowStockStrip({ product }: { product: Product }) {
  const badge = lowStockBadge(product, useBadges());
  if (!badge) return null;
  return (
    <p className="pointer-events-none absolute inset-x-0 bottom-0 py-1.5 text-center text-[11px] font-semibold tracking-[0.06em] uppercase backdrop-blur-sm" style={{ background: `${badge.bg}e6`, color: badge.fg }}>
      {badge.label}
    </p>
  );
}

export function WishlistButton({ product, className, variant = "floating" }: { product: Product; className?: string; variant?: "floating" | "inline" }) {
  const hydrated = useUI((s) => s.hydrated);
  const active = useWishlist((s) => s.ids.includes(product.id));
  const toggle = useWishlist((s) => s.toggle);
  const on = hydrated && active;

  const click = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const added = toggle(product.id);
    toast(added ? "Saved to your wishlist" : "Removed from wishlist", { description: product.name });
  };

  return (
    <button
      type="button"
      onClick={click}
      aria-pressed={on}
      aria-label={on ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`}
      className={cn(
        "relative inline-flex items-center justify-center transition-colors",
        variant === "floating" ? "size-11 rounded-full bg-ivory/90 text-ink backdrop-blur hover:bg-ivory" : "h-12 gap-2.5 border border-ink/15 px-5 text-ink hover:border-ink",
        className,
      )}
    >
      <motion.span key={String(on)} initial={{ scale: on ? 0.4 : 1 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 500, damping: 14 }} className="inline-flex">
        <Heart className={cn("size-[17px] stroke-[1.4] transition-colors", on && "fill-clay stroke-clay")} />
      </motion.span>
      {variant === "inline" && <span className="eyebrow">{on ? "Saved" : "Wishlist"}</span>}
      <AnimatePresence>
        {on && (
          <motion.span
            key="burst"
            aria-hidden
            className="pointer-events-none absolute inset-0 rounded-full border border-clay"
            initial={{ scale: 0.6, opacity: 0.9 }}
            animate={{ scale: 1.9, opacity: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.7, ease: "easeOut" }}
          />
        )}
      </AnimatePresence>
    </button>
  );
}

/** For the whole piece, or for the chosen size once there is one. */
export function StockLabel({ product, chosen }: { product: Product; chosen?: { size: string; left: number } }) {
  const threshold = useBadges().lowStockThreshold;
  const dispatch = useSettings().commerce.dispatchText;
  const map = {
    in_stock: { dot: "bg-olive", text: `In stock — ${dispatch.charAt(0).toLowerCase()}${dispatch.slice(1)}` },
    low_stock: { dot: "bg-clay", text: chosen ? `Only ${chosen.left} left in size ${chosen.size}` : `Only ${product.stock} left in this batch` },
    out_of_stock: { dot: "bg-taupe", text: chosen ? `Size ${chosen.size} is out of stock` : "Out of stock. Join the waitlist below" },
  };
  const status = !chosen ? product.stockStatus : chosen.left <= 0 ? "out_of_stock" : chosen.left < threshold ? "low_stock" : "in_stock";
  const { dot, text } = map[status];
  return (
    <p className="flex items-center gap-2.5 text-sm text-ink/80">
      <span className="relative flex size-2">
        {status !== "out_of_stock" && <span className={cn("absolute inline-flex size-full animate-ping rounded-full opacity-60", dot)} />}
        <span className={cn("relative inline-flex size-2 rounded-full", dot)} />
      </span>
      {text}
    </p>
  );
}

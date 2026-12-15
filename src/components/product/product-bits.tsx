"use client";

import { AnimatePresence, motion } from "motion/react";
import { Heart } from "lucide-react";
import { toast } from "sonner";
import { discountPercent, formatPrice } from "@/lib/format";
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
type BadgeKind = "sold_out" | "sale" | "limited" | "exclusive" | "new" | "trending" | "bestseller";

const BADGE_STYLE: Record<BadgeKind, string> = {
  sold_out: "bg-ink/85 text-ivory",
  sale: "bg-clay text-ivory",
  limited: "bg-beige text-ink",
  exclusive: "bg-ivory text-olive ring-1 ring-inset ring-olive/40",
  new: "bg-ivory text-ink",
  trending: "bg-ink text-ivory",
  bestseller: "bg-olive text-ivory",
};

export function getBadges(product: Product): { kind: BadgeKind; label: string }[] {
  if (product.stockStatus === "out_of_stock") return [{ kind: "sold_out", label: "Out of stock" }];
  const out: { kind: BadgeKind; label: string }[] = [];
  const off = discountPercent(product.price, product.salePrice);
  if (off) out.push({ kind: "sale", label: `Sale −${off}%` });
  if (product.labels?.includes("limited")) out.push({ kind: "limited", label: "Limited edition" });
  if (product.labels?.includes("exclusive")) out.push({ kind: "exclusive", label: "Exclusive" });
  if (product.isNewArrival) out.push({ kind: "new", label: "New arrival" });
  if (product.labels?.includes("trending")) out.push({ kind: "trending", label: "Trending" });
  if (product.isBestseller) out.push({ kind: "bestseller", label: "Bestseller" });
  return out;
}

export function ProductBadges({ product, className, max = 2 }: { product: Product; className?: string; max?: number }) {
  const badges = getBadges(product).slice(0, max);
  if (!badges.length) return null;
  return (
    <ul className={cn("flex flex-col items-start gap-1", className)} aria-label="Product labels">
      {badges.map((b) => (
        <li key={b.kind} className={cn("px-2 py-[5px] text-[11px] leading-none font-bold tracking-[0.1em] uppercase shadow-[0_1px_2px_rgba(0,0,0,0.06)]", BADGE_STYLE[b.kind])}>
          {b.label}
        </li>
      ))}
    </ul>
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
        variant === "floating" ? "size-10 rounded-full bg-ivory/90 text-ink backdrop-blur hover:bg-ivory" : "h-12 gap-2.5 border border-ink/15 px-5 text-ink hover:border-ink",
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

export function StockLabel({ product }: { product: Product }) {
  const map = {
    in_stock: { dot: "bg-olive", text: "In stock — ready to dispatch in 10–12 days" },
    low_stock: { dot: "bg-clay", text: `Only ${product.stock} left in this batch` },
    out_of_stock: { dot: "bg-taupe", text: "Sold out — join the waitlist below" },
  }[product.stockStatus];
  return (
    <p className="flex items-center gap-2.5 text-sm text-ink/80">
      <span className="relative flex size-2">
        {product.stockStatus !== "out_of_stock" && <span className={cn("absolute inline-flex size-full animate-ping rounded-full opacity-60", map.dot)} />}
        <span className={cn("relative inline-flex size-2 rounded-full", map.dot)} />
      </span>
      {map.text}
    </p>
  );
}

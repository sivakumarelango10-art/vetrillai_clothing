"use client";

import { AnimatePresence, motion } from "motion/react";
import { Heart } from "lucide-react";
import { toast } from "sonner";
import { discountPercent, formatPrice } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useUI } from "@/stores/ui";
import { useWishlist } from "@/stores/wishlist";
import type { Product } from "@/types";

export function Price({ price, salePrice, className, size = "md" }: { price: number; salePrice?: number; className?: string; size?: "sm" | "md" | "lg" }) {
  const off = discountPercent(price, salePrice);
  const text = size === "lg" ? "text-2xl" : size === "sm" ? "text-[13px]" : "text-sm";
  return (
    <div className={cn("flex flex-wrap items-baseline gap-x-2.5 gap-y-1 tabular-nums", className)}>
      <span className={cn(text, "text-ink", off && "text-clay")}>{formatPrice(salePrice ?? price)}</span>
      {off > 0 && (
        <>
          <span className={cn("text-taupe line-through", size === "lg" ? "text-base" : "text-xs")}>{formatPrice(price)}</span>
          <span className={cn("text-clay", size === "lg" ? "eyebrow" : "text-[11px]")}>{off}% off</span>
        </>
      )}
    </div>
  );
}

export function ProductBadges({ product, className }: { product: Product; className?: string }) {
  const badges: { label: string; tone: string }[] = [];
  if (product.stockStatus === "out_of_stock") badges.push({ label: "Sold out", tone: "bg-ink/80 text-ivory" });
  else {
    if (product.isNewArrival) badges.push({ label: "New", tone: "bg-ivory text-ink" });
    if (product.salePrice) badges.push({ label: "Sale", tone: "bg-clay text-ivory" });
    if (product.isBestseller && badges.length < 2) badges.push({ label: "Bestseller", tone: "bg-olive text-ivory" });
  }
  if (!badges.length) return null;
  return (
    <div className={cn("flex flex-col items-start gap-1.5", className)}>
      {badges.map((b) => (
        <span key={b.label} className={cn("px-2.5 py-1 text-[9.5px] font-medium tracking-[0.2em] uppercase", b.tone)}>
          {b.label}
        </span>
      ))}
    </div>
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
        variant === "floating" ? "size-9 rounded-full bg-ivory/85 text-ink backdrop-blur hover:bg-ivory" : "h-12 gap-2.5 border border-ink/15 px-5 text-ink hover:border-ink",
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

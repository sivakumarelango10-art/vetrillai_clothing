"use client";

import { AnimatePresence, motion } from "motion/react";
import { Plus, Star, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { blurProps } from "@/lib/images";
import { cn } from "@/lib/utils";
import { getCategoryName } from "@/services/products";
import { useCart } from "@/stores/cart";
import { useUI } from "@/stores/ui";
import type { Product } from "@/types";
import { Price, ProductBadges, WishlistButton } from "./product-bits";

const DEFAULT_SIZES = "(min-width: 1280px) 22vw, (min-width: 768px) 31vw, 48vw";

export function ProductCard({ product, priority = false, className, sizes = DEFAULT_SIZES }: { product: Product; priority?: boolean; className?: string; sizes?: string }) {
  const [quick, setQuick] = useState(false);
  const addItem = useCart((s) => s.addItem);
  const setCartOpen = useUI((s) => s.setCartOpen);
  const soldOut = product.stockStatus === "out_of_stock";
  const lowStock = product.stockStatus === "low_stock";
  const hasAlt = product.images.length > 1;
  const cover = product.images[0];
  const alt = product.images[1] ?? cover;
  const href = `/product/${product.slug}`;

  const quickAdd = (size: Product["sizes"][number]) => {
    addItem(product, { size });
    setQuick(false);
    toast.success("Added to your bag", {
      description: `${product.name} · Size ${size}`,
      action: { label: "View bag", onClick: () => setCartOpen(true) },
    });
  };

  return (
    <article className={cn("group/card relative flex flex-col", className)} onMouseLeave={() => setQuick(false)}>
      <div className="relative aspect-[3/4] overflow-hidden bg-sand">
        <Link href={href} aria-label={product.name} data-cursor="View" className="absolute inset-0 block">
          <Image
            src={cover.src}
            alt={cover.alt}
            fill
            priority={priority}
            sizes={sizes}
            className={cn(
              "object-cover object-[50%_20%] transition-[transform,opacity] duration-700 ease-[var(--ease-luxe)] md:group-hover/card:scale-[1.03]",
              hasAlt && "md:group-hover/card:opacity-0",
              soldOut && "opacity-70 grayscale-[40%]",
            )}
            {...blurProps(cover.src)}
          />
          {hasAlt && (
            <Image
              src={alt.src}
              alt=""
              aria-hidden
              fill
              loading="lazy"
              sizes={sizes}
              className="hidden scale-[1.04] object-cover object-[50%_20%] opacity-0 transition-[transform,opacity] duration-700 ease-[var(--ease-luxe)] md:block md:group-hover/card:scale-100 md:group-hover/card:opacity-100"
            />
          )}
        </Link>

        <ProductBadges product={product} className="pointer-events-none absolute top-2.5 left-2.5 sm:top-3 sm:left-3" />
        <WishlistButton product={product} className="absolute top-1.5 right-1.5 z-10 sm:top-2.5 sm:right-2.5" />

        {lowStock && !quick && (
          <p className="pointer-events-none absolute inset-x-0 bottom-0 bg-ivory/90 py-1.5 text-center text-[11px] font-semibold tracking-[0.06em] text-clay uppercase backdrop-blur-sm">
            Only {product.stock} left
          </p>
        )}

        {!soldOut && (
          <>
            <button
              type="button"
              onClick={() => setQuick((v) => !v)}
              aria-expanded={quick}
              aria-label={quick ? "Close size picker" : `Quick add ${product.name} to bag`}
              className={cn(
                "absolute right-1.5 z-10 inline-flex size-10 items-center justify-center rounded-full bg-ivory/95 text-ink shadow-sm backdrop-blur transition-[opacity,background-color,color] duration-300 hover:bg-ink hover:text-ivory sm:right-2.5 md:opacity-0 md:group-hover/card:opacity-100 md:focus-visible:opacity-100",
                lowStock && !quick ? "bottom-9" : "bottom-1.5 sm:bottom-2.5",
                quick && "bg-ink text-ivory md:opacity-100",
              )}
            >
              {quick ? <X className="size-4" /> : <Plus className="size-4" />}
            </button>
            <AnimatePresence>
              {quick && (
                <motion.div
                  initial={{ y: "100%" }}
                  animate={{ y: 0 }}
                  exit={{ y: "100%" }}
                  transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                  className="absolute inset-x-0 bottom-0 z-[5] bg-ivory/97 px-2.5 pt-3 pb-14 backdrop-blur sm:pb-16"
                  role="group"
                  aria-label="Choose a size"
                >
                  <p className="mb-2 text-center text-[11px] font-semibold tracking-[0.12em] text-taupe uppercase">Select size</p>
                  <div className="grid grid-cols-3 gap-1.5">
                    {product.sizes.map((s) => (
                      <button key={s} type="button" onClick={() => quickAdd(s)} className="h-10 border border-ink/15 text-[13px] font-medium transition-colors hover:border-ink hover:bg-ink hover:text-ivory">
                        {s}
                      </button>
                    ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </>
        )}
      </div>

      <div className="mt-3 flex flex-1 flex-col">
        <div className="flex items-center justify-between gap-2">
          <p className="truncate text-[11px] font-semibold tracking-[0.12em] text-taupe uppercase">{getCategoryName(product.category)}</p>
          <span className="flex shrink-0 items-center gap-1 text-[12px] font-medium text-ink/70" aria-label={`Rated ${product.rating} out of 5`}>
            <Star className="size-3 fill-clay stroke-clay" /> {product.rating.toFixed(1)}
          </span>
        </div>
        <h3 className="product-name mt-1 line-clamp-2">
          <Link href={href} className="transition-colors hover:text-olive">
            {product.name}
          </Link>
        </h3>
        <Price price={product.price} salePrice={product.salePrice} className="mt-1.5" />
        {product.colors.length > 0 && (
          <div className="mt-2 flex items-center gap-2" aria-label={`Colour: ${product.colors.map((c) => c.name).join(", ")}`}>
            {product.colors.map((c) => (
              <span key={c.name} className="size-3 rounded-full ring-1 ring-ink/15 ring-offset-2 ring-offset-ivory" style={{ background: c.hex }} />
            ))}
            <span className="truncate text-[12px] text-taupe">{product.colors[0].name}</span>
          </div>
        )}
      </div>
    </article>
  );
}

export function ProductCardSkeleton() {
  return (
    <div aria-hidden>
      <div className="skeleton-shimmer aspect-[3/4]" />
      <div className="skeleton-shimmer mt-3 h-3 w-1/3" />
      <div className="skeleton-shimmer mt-2 h-5 w-3/4" />
      <div className="skeleton-shimmer mt-2 h-4 w-1/4" />
    </div>
  );
}

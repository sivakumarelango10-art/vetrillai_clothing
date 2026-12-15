"use client";

import { AnimatePresence, motion } from "motion/react";
import { Plus, Star } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { getCategoryName } from "@/services/products";
import { cn } from "@/lib/utils";
import { useCart } from "@/stores/cart";
import { useUI } from "@/stores/ui";
import type { Product } from "@/types";
import { Price, ProductBadges, WishlistButton } from "./product-bits";

export function ProductCard({ product, priority = false, className, sizes = "(min-width: 1280px) 25vw, (min-width: 768px) 33vw, 50vw" }: { product: Product; priority?: boolean; className?: string; sizes?: string }) {
  const [quick, setQuick] = useState(false);
  const addItem = useCart((s) => s.addItem);
  const setCartOpen = useUI((s) => s.setCartOpen);
  const soldOut = product.stockStatus === "out_of_stock";
  const second = product.images[1] ?? product.images[0];

  const quickAdd = (size: Product["sizes"][number]) => {
    addItem(product, { size });
    setQuick(false);
    toast.success("Added to your bag", {
      description: `${product.name} · Size ${size}`,
      action: { label: "View bag", onClick: () => setCartOpen(true) },
    });
  };

  return (
    <article className={cn("group/card relative", className)} onMouseLeave={() => setQuick(false)}>
      <div className="relative aspect-[3/4] overflow-hidden bg-sand">
        <Link href={`/product/${product.slug}`} aria-label={product.name} data-cursor="View" className="absolute inset-0 block">
          <Image
            src={product.images[0].src}
            alt={product.images[0].alt}
            fill
            priority={priority}
            sizes={sizes}
            className={cn("object-cover transition-[transform,opacity] duration-[1.2s] ease-[var(--ease-luxe)] group-hover/card:scale-[1.04]", second !== product.images[0] && "md:group-hover/card:opacity-0", soldOut && "grayscale-[35%]")}
          />
          {second !== product.images[0] && (
            <Image
              src={second.src}
              alt=""
              aria-hidden
              fill
              sizes={sizes}
              className="hidden scale-[1.06] object-cover opacity-0 transition-[transform,opacity] duration-[1.2s] ease-[var(--ease-luxe)] md:block md:group-hover/card:scale-100 md:group-hover/card:opacity-100"
            />
          )}
        </Link>

        <ProductBadges product={product} className="pointer-events-none absolute top-3 left-3" />
        <WishlistButton product={product} className="absolute top-3 right-3 z-10" />

        {!soldOut && (
          <>
            <button
              type="button"
              onClick={() => setQuick((v) => !v)}
              aria-expanded={quick}
              aria-label={`Quick add ${product.name}`}
              className={cn(
                "absolute right-3 bottom-3 z-10 inline-flex size-9 items-center justify-center rounded-full bg-ivory/90 text-ink shadow-sm backdrop-blur transition-all duration-500 hover:bg-ink hover:text-ivory md:opacity-0 md:group-hover/card:opacity-100",
                quick && "rotate-45 bg-ink text-ivory md:opacity-100",
              )}
            >
              <Plus className="size-4" />
            </button>
            <AnimatePresence>
              {quick && (
                <motion.div
                  initial={{ y: "100%" }}
                  animate={{ y: 0 }}
                  exit={{ y: "100%" }}
                  transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                  className="absolute inset-x-0 bottom-0 z-[5] bg-ivory/95 px-3 pt-3 pb-14 backdrop-blur"
                >
                  <p className="eyebrow mb-2 text-center text-[9.5px] text-taupe">Select size</p>
                  <div className="flex flex-wrap justify-center gap-1.5">
                    {product.sizes.map((s, i) => (
                      <motion.button
                        key={s}
                        type="button"
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.05 + i * 0.03 }}
                        onClick={() => quickAdd(s)}
                        className="h-8 min-w-9 border border-ink/15 px-2 text-xs transition-colors hover:border-ink hover:bg-ink hover:text-ivory"
                      >
                        {s}
                      </motion.button>
                    ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </>
        )}
      </div>

      <div className="mt-3.5 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="eyebrow mb-1 truncate text-[9.5px] text-taupe">{getCategoryName(product.category)}</p>
          <h3 className="line-clamp-1 font-display text-[1.2rem] leading-snug text-ink sm:text-[1.32rem]">
            <Link href={`/product/${product.slug}`} className="transition-colors hover:text-olive">
              {product.name}
            </Link>
          </h3>
        </div>
        <span className="mt-4 hidden shrink-0 items-center gap-1 text-xs text-taupe sm:flex">
          <Star className="size-3 fill-beige stroke-beige" /> {product.rating.toFixed(1)}
        </span>
      </div>
      <Price price={product.price} salePrice={product.salePrice} className="mt-1" />
      <div className="mt-2.5 flex items-center gap-1.5" aria-label={`Colour: ${product.colors.map((c) => c.name).join(", ")}`}>
        {product.colors.map((c) => (
          <span key={c.name} className="size-3 rounded-full ring-1 ring-ink/15 ring-offset-2 ring-offset-ivory" style={{ background: c.hex }} />
        ))}
      </div>
    </article>
  );
}

export function ProductCardSkeleton() {
  return (
    <div aria-hidden>
      <div className="skeleton-shimmer aspect-[3/4]" />
      <div className="skeleton-shimmer mt-4 h-3 w-1/3" />
      <div className="skeleton-shimmer mt-2 h-5 w-3/4" />
      <div className="skeleton-shimmer mt-2 h-4 w-1/4" />
    </div>
  );
}

"use client";

import { AnimatePresence, motion } from "motion/react";
import { Heart, ShoppingBag, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { colorInStock } from "@/cms/catalog";
import { useKnownProducts } from "@/cms/client/site-context";
import { cn } from "@/lib/utils";
import { useCart } from "@/stores/cart";
import { useUI } from "@/stores/ui";
import { useWishlist } from "@/stores/wishlist";
import type { Product, Size } from "@/types";
import { Price } from "../product/product-bits";
import { LuxeButton, LuxeLink } from "./luxe-button";

function WishlistItem({ product }: { product: Product }) {
  const remove = useWishlist((s) => s.remove);
  const addItem = useCart((s) => s.addItem);
  const setCartOpen = useUI((s) => s.setCartOpen);
  const [size, setSize] = useState<Size | null>(null);
  const soldOut = product.stockStatus === "out_of_stock";

  const move = () => {
    if (!size) {
      toast.error("Choose a size first");
      return;
    }
    const color = colorInStock(product, size);
    if (!color || !addItem(product, { size, color })) {
      toast.error("Your bag already has every piece we have in this size");
      return;
    }
    remove(product.id);
    toast.success("Moved to your bag", { description: `${product.name} · Size ${size}`, action: { label: "View bag", onClick: () => setCartOpen(true) } });
  };

  return (
    <motion.li layout initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.9, transition: { duration: 0.35 } }} transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}>
      <div className="group relative aspect-[3/4] overflow-hidden bg-sand">
        <Link href={`/product/${product.slug}`} aria-label={product.name}>
          <Image src={product.images[0].src} alt={product.images[0].alt} fill sizes="(min-width:1024px) 25vw, 50vw" className="object-cover transition-transform duration-[1.2s] group-hover:scale-105" />
        </Link>
        <button
          onClick={() => {
            remove(product.id);
            toast("Removed from wishlist", { description: product.name });
          }}
          aria-label={`Remove ${product.name} from wishlist`}
          className="absolute top-3 right-3 inline-flex size-11 items-center justify-center rounded-full bg-ivory/90 backdrop-blur transition-transform hover:rotate-90"
        >
          <X className="size-4" />
        </button>
      </div>
      <Link href={`/product/${product.slug}`} className="mt-3 line-clamp-1 block font-display text-xl hover:text-olive touch:mt-1 touch:leading-[2.75rem]">
        {product.name}
      </Link>
      <Price price={product.price} salePrice={product.salePrice} className="mt-1" />
      {soldOut ? (
        <p className="mt-3 text-xs text-taupe">Out of stock. We&apos;ll keep it here for you.</p>
      ) : (
        <>
          <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label="Size">
            {product.sizes.map((s) => (
              <button key={s} aria-label={colorInStock(product, s) ? s : `${s} (out of stock)`} onClick={() => setSize(s)} disabled={!colorInStock(product, s)} aria-pressed={size === s} className={cn("disabled:pointer-events-none disabled:text-ink/30 disabled:line-through h-8 min-w-9 touch:h-11 touch:min-w-11 border px-2 text-xs transition-colors", size === s ? "border-ink bg-ink text-ivory" : "border-ink/15 hover:border-ink")}>
                {s}
              </button>
            ))}
          </div>
          <LuxeButton size="sm" full className="mt-3" onClick={move}>
            <ShoppingBag /> Add to bag
          </LuxeButton>
        </>
      )}
    </motion.li>
  );
}

export function WishlistView({ compact = false }: { compact?: boolean }) {
  const hydrated = useUI((s) => s.hydrated);
  const ids = useWishlist((s) => s.ids);
  const clear = useWishlist((s) => s.clear);
  const products = useKnownProducts();
  const list = ids.map((id) => products.find((p) => p.id === id)).filter((p): p is Product => Boolean(p));

  if (!hydrated) {
    return (
      <div className="grid grid-cols-2 gap-5 md:grid-cols-3 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="skeleton-shimmer aspect-[3/4]" />
        ))}
      </div>
    );
  }

  if (!list.length) {
    return (
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className={cn("flex flex-col items-center text-center", compact ? "py-12" : "py-20")}>
        <motion.div animate={{ scale: [1, 1.08, 1] }} transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut" }} className="flex size-20 items-center justify-center rounded-full bg-sand">
          <Heart className="size-8 stroke-[1.1] text-clay" />
        </motion.div>
        <h2 className="mt-6 font-display text-3xl">Your wishlist is empty</h2>
        <p className="mt-2 max-w-sm text-sm text-taupe">Tap the heart on any piece to save it here for later.</p>
        <LuxeLink href="/shop" className="mt-8">
          Discover the collection
        </LuxeLink>
      </motion.div>
    );
  }

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <p className="text-sm text-taupe">
          {list.length} saved {list.length === 1 ? "piece" : "pieces"}
        </p>
        <button onClick={clear} className="eyebrow link-underline text-taupe">
          Clear all
        </button>
      </div>
      <motion.ul layout className={cn("grid grid-cols-2 gap-x-3 gap-y-10 sm:gap-x-5 md:grid-cols-3", !compact && "lg:grid-cols-4")}>
        <AnimatePresence mode="popLayout">
          {list.map((p) => (
            <WishlistItem key={p.id} product={p} />
          ))}
        </AnimatePresence>
      </motion.ul>
    </div>
  );
}

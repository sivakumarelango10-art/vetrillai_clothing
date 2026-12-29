"use client";

import { motion } from "motion/react";
import { X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { toast } from "sonner";
import { useSettings } from "@/cms/client/site-context";
import { formatPrice } from "@/lib/format";
import { limitText, orderable } from "@/lib/quantity";
import { cn } from "@/lib/utils";
import { useCart } from "@/stores/cart";
import { QuantityStepper } from "../shared/quantity-stepper";
import type { BagItem } from "./use-bag";

/** What the stock means for one line of the bag. */
export function StockNote({ item }: { item: BagItem }) {
  if (!item.available) return <p className="mt-1 text-xs text-destructive">Out of stock. Please remove it from your bag.</p>;
  if (item.quantity > orderable(item.available)) return <p className="mt-1 text-xs text-destructive">{limitText(item.available)} Please lower the quantity.</p>;
  if (item.quantity === orderable(item.available)) return <p className="mt-1 text-xs text-taupe">{limitText(item.available)}</p>;
  return null;
}

export function CartLine({ item, compact = false, onNavigate }: { item: BagItem; compact?: boolean; onNavigate?: () => void }) {
  const update = useCart((s) => s.updateQuantity);
  const removeItem = useCart((s) => s.removeItem);
  const restore = useCart((s) => s.restore);
  const remove = () => {
    const removed = useCart.getState().items.filter((i) => i.key === item.key);
    removeItem(item.key);
    toast("Removed from your bag", { description: item.name, action: { label: "Undo", onClick: () => restore(removed) } });
  };
  return (
    <motion.li
      layout
      initial={{ opacity: 0, x: 24 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -40, height: 0, marginTop: 0, paddingTop: 0, paddingBottom: 0 }}
      transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
      className="flex gap-4 overflow-hidden border-b border-ink/8 py-5"
    >
      <Link href={`/product/${item.slug}`} onClick={onNavigate} className={cn("relative shrink-0 overflow-hidden bg-sand", compact ? "h-28 w-21" : "h-36 w-27 sm:h-44 sm:w-33")}>
        <Image src={item.image} alt={item.name} fill sizes="140px" className="object-cover" />
      </Link>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <Link href={`/product/${item.slug}`} onClick={onNavigate} className="line-clamp-2 font-display text-lg leading-tight text-ink hover:text-olive">
              {item.name}
            </Link>
            <p className="mt-1 text-xs tracking-wide text-taupe">
              Size {item.size}
              {item.color !== "Default" && ` · ${item.color}`}
            </p>
            <StockNote item={item} />
          </div>
          <button onClick={remove} aria-label={`Remove ${item.name}`} className="-mt-2 -mr-2 inline-flex size-11 shrink-0 items-center justify-center rounded-full text-taupe transition-colors hover:bg-ink/5 hover:text-ink">
            <X className="size-4" />
          </button>
        </div>
        <div className="mt-auto flex items-end justify-between gap-3 pt-3">
          {item.available > 0 ? <QuantityStepper size="sm" label={`Quantity of ${item.name}`} value={item.quantity} available={item.available} onChange={(v) => update(item.key, v, item.available)} /> : <span />}
          <div className="text-right">
            <p className="text-sm text-ink tabular-nums">{formatPrice(item.price * item.quantity)}</p>
            {item.compareAt && <p className="text-xs text-taupe line-through tabular-nums">{formatPrice(item.compareAt * item.quantity)}</p>}
          </div>
        </div>
      </div>
    </motion.li>
  );
}

export function FreeShippingMeter({ subtotal }: { subtotal: number }) {
  const FREE_SHIPPING_THRESHOLD = useSettings().commerce.freeShippingThreshold;
  const pct = FREE_SHIPPING_THRESHOLD > 0 ? Math.min(100, (subtotal / FREE_SHIPPING_THRESHOLD) * 100) : 100;
  const remaining = FREE_SHIPPING_THRESHOLD - subtotal;
  return (
    <div>
      <p className="text-xs text-ink/80">
        {remaining > 0 ? (
          <>
            You&apos;re <span className="font-medium text-olive">{formatPrice(remaining)}</span> away from complimentary shipping
          </>
        ) : (
          <span className="text-olive">Complimentary shipping unlocked ✦</span>
        )}
      </p>
      <div className="mt-2.5 h-[3px] w-full overflow-hidden bg-ink/8">
        <motion.div className="h-full bg-olive" initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }} />
      </div>
    </div>
  );
}

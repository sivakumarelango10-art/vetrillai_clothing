"use client";

import { motion } from "motion/react";
import { Minus, Plus, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { toast } from "sonner";
import { useSettings } from "@/cms/client/site-context";
import { formatPrice } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useCart } from "@/stores/cart";
import type { BagItem } from "./use-bag";

export function QuantityStepper({ value, onChange, max = 10, min = 1, size = "md", label = "Quantity" }: { value: number; onChange: (v: number) => void; max?: number; min?: number; size?: "sm" | "md"; label?: string }) {
  const h = size === "sm" ? "h-10 touch:h-11" : "h-12";
  return (
    <div className={cn("inline-flex items-center border border-ink/15", h)} role="group" aria-label={label}>
      <button type="button" className={cn("flex h-full items-center justify-center text-ink/70 transition-colors hover:text-ink disabled:opacity-30", size === "sm" ? "w-10 touch:w-11" : "w-11")} onClick={() => onChange(value - 1)} disabled={value <= min} aria-label="Decrease quantity">
        <Minus className="size-3.5" />
      </button>
      <motion.span key={value} initial={{ y: -6, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className={cn("text-center text-sm tabular-nums", size === "sm" ? "w-6" : "w-9")} aria-live="polite">
        {value}
      </motion.span>
      <button type="button" className={cn("flex h-full items-center justify-center text-ink/70 transition-colors hover:text-ink disabled:opacity-30", size === "sm" ? "w-10 touch:w-11" : "w-11")} onClick={() => onChange(value + 1)} disabled={value >= max} aria-label="Increase quantity">
        <Plus className="size-3.5" />
      </button>
    </div>
  );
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
            {item.available < item.quantity && <p className="mt-1 text-xs text-destructive">{item.available ? `Only ${item.available} left. Please lower the quantity.` : "Sold out. Please remove it from your bag."}</p>}
          </div>
          <button onClick={remove} aria-label={`Remove ${item.name}`} className="-mt-2 -mr-2 inline-flex size-11 shrink-0 items-center justify-center rounded-full text-taupe transition-colors hover:bg-ink/5 hover:text-ink">
            <X className="size-4" />
          </button>
        </div>
        <div className="mt-auto flex items-end justify-between gap-3 pt-3">
          <QuantityStepper size="sm" value={item.quantity} max={Math.min(10, item.available)} min={0} onChange={(v) => (v ? update(item.key, v) : remove())} />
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

"use client";

import { AnimatePresence, motion } from "motion/react";
import { ArrowLeft, Lock, ShoppingBag } from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";
import { useCatalog } from "@/cms/client/site-context";
import { formatPrice } from "@/lib/format";
import { useCart } from "@/stores/cart";
import { useUI } from "@/stores/ui";
import { ProductRail } from "../home/product-rail";
import { LuxeLink } from "../shared/luxe-button";
import { ReturnPolicy } from "../shared/return-policy";
import { CartLine, FreeShippingMeter } from "./cart-parts";
import { CouponField } from "./coupon-field";
import { useBag, useQuote, type BagQuote } from "./use-bag";

/** `fees` names what the total for extras is made of. `children` stands under the total. */
export function OrderSummary({ cta = true, price, fees = [], children }: { cta?: boolean; price: BagQuote; fees?: { label: string; amount: number }[]; children?: React.ReactNode }) {
  const coupon = useCart((s) => s.coupon);
  const t = price.totals;
  return (
    <div className="bg-paper p-6 sm:p-8">
      <h2 className="font-display text-2xl">Order summary</h2>
      <div className="mt-5">
        <FreeShippingMeter subtotal={t.subtotal} />
      </div>
      <div className="mt-6">
        <CouponField />
      </div>
      <dl className="mt-6 space-y-2.5 border-t border-ink/10 pt-6 text-sm">
        <div className="flex justify-between">
          <dt className="text-taupe">Subtotal ({t.itemCount} {t.itemCount === 1 ? "item" : "items"})</dt>
          <dd className="tabular-nums">{formatPrice(t.subtotal + t.savings)}</dd>
        </div>
        {t.savings > 0 && (
          <div className="flex justify-between text-clay">
            <dt>Sale savings</dt>
            <dd className="tabular-nums">−{formatPrice(t.savings)}</dd>
          </div>
        )}
        <AnimatePresence>
          {t.couponDiscount > 0 && (
            <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="flex justify-between text-olive">
              <dt>Coupon ({coupon?.code})</dt>
              <dd className="tabular-nums">−{formatPrice(t.couponDiscount)}</dd>
            </motion.div>
          )}
        </AnimatePresence>
        <div className="flex justify-between">
          <dt className="text-taupe">Shipping</dt>
          <dd>{t.shipping === 0 ? "Complimentary" : formatPrice(t.shipping)}</dd>
        </div>
        {(fees.reduce((n, f) => n + f.amount, 0) === t.fees ? fees : [{ label: "Fees", amount: t.fees }]).map(
          (f) =>
            f.amount > 0 && (
              <div key={f.label} className="flex justify-between">
                <dt className="text-taupe">{f.label}</dt>
                <dd className="tabular-nums">{formatPrice(f.amount)}</dd>
              </div>
            ),
        )}
        <div aria-busy={price.loading} className="flex items-baseline justify-between border-t border-ink/10 pt-4">
          <dt className="eyebrow">{cta ? "Estimated total" : "Total"}</dt>
          <dd className="font-display text-3xl tabular-nums">
            <motion.span key={t.total} initial={{ opacity: 0.3, y: -4 }} animate={{ opacity: 1, y: 0 }} className="inline-block">
              {formatPrice(t.total)}
            </motion.span>
          </dd>
        </div>
        <p className="text-[11px] text-taupe">Inclusive of GST.{cta && " Delivery options are chosen at checkout."}</p>
      </dl>
      <ReturnPolicy className="mt-3" />
      {cta && price.problem && <p role="alert" className="mt-5 border border-destructive/30 bg-destructive/5 p-3 text-xs text-destructive">{price.problem}</p>}
      {cta && (
        <>
          <LuxeLink href="/checkout" full size="lg" className="mt-6">
            <Lock /> Continue to checkout
          </LuxeLink>
          <LuxeLink href="/shop" variant="link" className="mt-4 w-full justify-center">
            Continue shopping
          </LuxeLink>
        </>
      )}
      {children}
    </div>
  );
}

export function CartPageView() {
  const hydrated = useUI((s) => s.hydrated);
  const items = useBag();
  const price = useQuote(items);
  const clear = () => {
    const { items, coupon, clear, restore, applyCoupon } = useCart.getState();
    clear();
    toast("Your bag is empty", {
      action: {
        label: "Undo",
        onClick: () => {
          restore(items);
          if (coupon) applyCoupon(coupon);
        },
      },
    });
  };
  const { products } = useCatalog();
  const suggestions = products.filter((p) => !items.some((i) => i.productId === p.id) && p.stockStatus !== "out_of_stock").slice(0, 8);

  if (!hydrated) {
    return (
      // As tall as the window, so the footer doesn't jump when the bag appears.
      <div className="container-luxe grid min-h-svh content-start gap-10 py-16 lg:grid-cols-12" role="status" aria-label="Loading your bag">
        <div className="space-y-4 lg:col-span-7">
          {[0, 1].map((i) => (
            <div key={i} className="flex gap-4">
              <div className="skeleton-shimmer h-44 w-33" />
              <div className="flex-1 space-y-2">
                <div className="skeleton-shimmer h-5 w-2/3" />
                <div className="skeleton-shimmer h-4 w-1/3" />
              </div>
            </div>
          ))}
        </div>
        <div className="skeleton-shimmer h-96 lg:col-span-5" />
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <>
        <div className="container-luxe flex flex-col items-center py-24 text-center">
          <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="flex size-24 items-center justify-center rounded-full bg-sand">
            <ShoppingBag className="size-9 stroke-[1.1] text-olive" />
          </motion.div>
          <h1 className="display-md mt-8">Your bag is empty</h1>
          <p className="mt-3 max-w-sm text-sm text-taupe">Looks like you haven&apos;t added anything yet. Our newest pieces are waiting.</p>
          <LuxeLink href="/shop" size="lg" className="mt-10">
            Start shopping
          </LuxeLink>
        </div>
        <div className="bg-paper">
          <ProductRail eyebrow="Handpicked" title="You might like" products={suggestions} href="/shop" />
        </div>
      </>
    );
  }

  return (
    <>
      <div className="container-luxe pt-10 pb-20 lg:pt-14">
        <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="eyebrow text-olive">Your selection</p>
            <h1 className="display-lg mt-3">Shopping bag</h1>
          </div>
          <div className="flex items-center gap-6">
            <Link href="/shop" className="eyebrow inline-flex min-h-11 items-center gap-2 text-ink/70 hover:text-ink">
              <ArrowLeft className="size-3.5" /> Continue shopping
            </Link>
            <button onClick={clear} className="eyebrow min-h-11 text-taupe hover:text-ink">
              Clear bag
            </button>
          </div>
        </div>
        <div className="grid gap-10 lg:grid-cols-12 lg:gap-14">
          <ul className="min-w-0 border-t border-ink/10 lg:col-span-7">
            <AnimatePresence initial={false}>
              {items.map((i) => (
                <CartLine key={i.key} item={i} />
              ))}
            </AnimatePresence>
          </ul>
          <div className="min-w-0 lg:col-span-5">
            <div className="lg:sticky lg:top-[calc(var(--header-h)+1.5rem)]">
              <OrderSummary price={price} />
            </div>
          </div>
        </div>
      </div>
      <div className="bg-paper">
        <ProductRail eyebrow="Complete the look" title="Pairs beautifully with" products={suggestions} href="/shop" />
      </div>
    </>
  );
}

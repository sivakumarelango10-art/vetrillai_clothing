"use client";

import { AnimatePresence, motion } from "motion/react";
import { Loader2, Tag, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { checkCouponAction } from "@/server/actions/shop";
import { useCart } from "@/stores/cart";
import { basketOf } from "./use-bag";

export function CouponField() {
  const coupon = useCart((s) => s.coupon);
  const apply = useCart((s) => s.applyCoupon);
  const remove = useCart((s) => s.removeCoupon);
  const note = useCart((s) => s.couponNote);
  const [code, setCode] = useState("");
  const [typedError, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const error = typedError ?? (note || null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) return setError("Enter a code");
    setLoading(true);
    const res = await checkCouponAction(code, basketOf(useCart.getState().items)).catch(() => ({ ok: false as const, error: "We couldn't reach the store. Please try again." }));
    setLoading(false);
    if (!res.ok) return setError(res.error);
    apply({ code: res.data.code, description: res.data.description });
    setCode("");
    setError(null);
    toast.success(`${res.data.code} applied`, { description: res.data.description });
  };

  return (
    <div>
      <AnimatePresence mode="wait" initial={false}>
        {coupon ? (
          <motion.div key="applied" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} className="flex items-center justify-between bg-olive/10 px-4 py-3 text-sm">
            <span className="flex items-center gap-2 text-olive">
              <Tag className="size-4" /> <span className="font-medium">{coupon.code}</span> · {coupon.description}
            </span>
            <button type="button" onClick={() => remove()} aria-label="Remove coupon" className="text-olive hover:text-ink">
              <X className="size-4" />
            </button>
          </motion.div>
        ) : (
          <motion.form key="form" onSubmit={submit} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} noValidate>
            <label htmlFor="coupon" className="eyebrow mb-2 block text-[11px] text-taupe">
              Coupon code
            </label>
            <div className="flex">
              <input
                id="coupon"
                value={code}
                onChange={(e) => {
                  setCode(e.target.value.toUpperCase());
                  setError(null);
                  if (note) remove();
                }}
                placeholder="Enter code"
                className="h-11 min-w-0 flex-1 border border-r-0 border-ink/15 bg-paper px-3 text-sm uppercase outline-none placeholder:normal-case focus:border-ink"
                aria-invalid={!!error}
              />
              <button type="submit" disabled={loading} className="eyebrow h-11 shrink-0 bg-ink px-5 text-[11px] text-ivory transition-opacity hover:opacity-85 disabled:opacity-60">
                {loading ? <Loader2 className="size-4 animate-spin" /> : "Apply"}
              </button>
            </div>
            <AnimatePresence>
              {error && (
                <motion.p initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="mt-2 text-xs text-destructive" role="alert">
                  {error}
                </motion.p>
              )}
            </AnimatePresence>
          </motion.form>
        )}
      </AnimatePresence>
    </div>
  );
}

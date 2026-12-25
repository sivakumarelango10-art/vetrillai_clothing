"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { AnimatePresence, motion } from "motion/react";
import { Banknote, Check, CreditCard, Info, Lock, ShieldCheck, Smartphone, Truck } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useSettings } from "@/cms/client/site-context";
import { formatPrice } from "@/lib/format";
import { computeTotals } from "@/lib/pricing";
import { cn } from "@/lib/utils";
import { placeOrder } from "@/services/commerce";
import { useCart } from "@/stores/cart";
import { useAuth, useUI } from "@/stores/ui";
import { OrderSummary } from "../cart/cart-page";
import { Field, INDIAN_STATES, SelectField } from "../forms/field";
import { EASE } from "../motion/reveal";
import { LuxeButton, LuxeLink } from "../shared/luxe-button";

const schema = z.object({
  email: z.email("Enter a valid email"),
  phone: z.string().regex(/^[6-9]\d{9}$/, "Enter a valid 10-digit mobile number"),
  firstName: z.string().min(2, "First name is required"),
  lastName: z.string().min(1, "Last name is required"),
  address1: z.string().min(5, "Enter your house / street address"),
  address2: z.string().optional(),
  city: z.string().min(2, "City is required"),
  state: z.string().min(2, "Select your state"),
  pincode: z.string().regex(/^[1-9][0-9]{5}$/, "Enter a valid 6-digit PIN code"),
  delivery: z.enum(["standard", "priority"]),
  payment: z.enum(["razorpay", "cod"]),
  saveInfo: z.boolean().optional(),
});
type Values = z.infer<typeof schema>;



function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <motion.section initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: n * 0.08, duration: 0.7, ease: EASE }} className="border-t border-ink/10 py-8 first:border-t-0 first:pt-0">
      <h2 className="mb-6 flex items-center gap-3 font-display text-2xl">
        <span className="flex size-7 items-center justify-center rounded-full border border-ink/20 font-sans text-xs">{n}</span>
        {title}
      </h2>
      {children}
    </motion.section>
  );
}

export function CheckoutView() {
  const hydrated = useUI((s) => s.hydrated);
  const items = useCart((s) => s.items);
  const coupon = useCart((s) => s.coupon);
  const user = useAuth((s) => s.user);
  const [result, setResult] = useState<{ reference: string; payment: Values["payment"] } | null>(null);
  const { commerce, payments } = useSettings();
  const onlineMethods = [payments.upi && "UPI", payments.cards && "cards", payments.netbanking && "net banking", payments.wallets && "wallets"].filter(Boolean).join(", ");
  const COD_FEE = commerce.codFee;
  const PRIORITY_FEE = commerce.priorityFee;
  const totals = computeTotals(items, coupon, commerce);
  const PAYMENT_METHODS = [
    { id: "razorpay" as const, title: "Pay online with Razorpay", desc: onlineMethods.charAt(0).toUpperCase() + onlineMethods.slice(1), icons: [Smartphone, CreditCard], badge: "Coming soon" as string | null },
    ...(commerce.codEnabled ? [{ id: "cod" as const, title: "Cash on Delivery", desc: `Pay when your order arrives · ₹${COD_FEE} handling fee`, icons: [Banknote], badge: null as string | null }] : []),
  ];

  const { register, handleSubmit, control, setValue, formState } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { delivery: "standard", payment: "razorpay", email: user?.email ?? "", firstName: user?.firstName ?? "", saveInfo: true },
  });
  const payment = useWatch({ control, name: "payment" });
  const delivery = useWatch({ control, name: "delivery" });
  const e = formState.errors;

  const extra = (delivery === "priority" ? PRIORITY_FEE : 0) + (payment === "cod" ? COD_FEE : 0);

  const onSubmit = async (v: Values) => {
    const res = await placeOrder({ ...v, items, coupon: coupon?.code });
    setResult({ reference: res.reference, payment: v.payment });
  };

  if (!hydrated) return <div className="container-luxe py-24"><div className="skeleton-shimmer h-[60vh]" /></div>;

  if (!items.length) {
    return (
      <div className="container-luxe flex flex-col items-center py-28 text-center">
        <h1 className="display-md">Your bag is empty</h1>
        <p className="mt-3 text-sm text-taupe">Add a piece or two before checking out.</p>
        <LuxeLink href="/shop" className="mt-8">
          Shop the collection
        </LuxeLink>
      </div>
    );
  }

  return (
    <div className="container-luxe pt-10 pb-24 lg:pt-14">
      <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow text-olive">Secure checkout</p>
          <h1 className="display-lg mt-3">Checkout</h1>
        </div>
        <ol className="flex items-center gap-3 text-xs text-taupe" aria-label="Checkout progress">
          {["Bag", "Details", "Payment"].map((s, i) => (
            <li key={s} className="flex items-center gap-3">
              <span className={cn("flex items-center gap-2", i <= 1 && "text-ink")}>
                <span className={cn("flex size-5 items-center justify-center rounded-full text-[11px]", i === 0 ? "bg-olive text-ivory" : i === 1 ? "border border-ink" : "border border-ink/20")}>{i === 0 ? <Check className="size-3" /> : i + 1}</span>
                {s}
              </span>
              {i < 2 && <span className="h-px w-6 bg-ink/20" />}
            </li>
          ))}
        </ol>
      </div>

      <div className="grid gap-12 lg:grid-cols-12 lg:gap-16">
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="min-w-0 lg:col-span-7" aria-label="Checkout form">
          <Step n={1} title="Contact">
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Email" type="email" autoComplete="email" placeholder="you@example.com" error={e.email?.message} {...register("email")} />
              <Field label="Mobile number" type="tel" inputMode="numeric" autoComplete="tel-national" placeholder="98765 43210" maxLength={10} error={e.phone?.message} hint="For delivery updates via SMS/WhatsApp" {...register("phone")} />
            </div>
            {!user && (
              <p className="mt-4 text-xs text-taupe">
                Have an account?{" "}
                <Link href="/login?next=/checkout" className="link-underline text-ink">
                  Sign in
                </Link>{" "}
                for faster checkout.
              </p>
            )}
          </Step>

          <Step n={2} title="Shipping address">
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="First name" autoComplete="given-name" error={e.firstName?.message} {...register("firstName")} />
              <Field label="Last name" autoComplete="family-name" error={e.lastName?.message} {...register("lastName")} />
              <Field containerClassName="sm:col-span-2" label="Address" autoComplete="address-line1" placeholder="House no., building, street" error={e.address1?.message} {...register("address1")} />
              <Field containerClassName="sm:col-span-2" label="Apartment, landmark (optional)" autoComplete="address-line2" {...register("address2")} />
              <Field label="City" autoComplete="address-level2" error={e.city?.message} {...register("city")} />
              <SelectField label="State" options={INDIAN_STATES} error={e.state?.message} {...register("state")} />
              <Field label="PIN code" inputMode="numeric" autoComplete="postal-code" maxLength={6} error={e.pincode?.message} {...register("pincode")} />
              <label className="flex items-center gap-3 self-end pb-3 text-sm text-ink/80">
                <input type="checkbox" className="size-4 accent-[var(--color-olive)]" {...register("saveInfo")} /> Save for next time
              </label>
            </div>
          </Step>

          <Step n={3} title="Delivery">
            <div className="grid gap-3">
              {[
                { id: "standard" as const, title: "Standard", desc: "Dispatch in 10–12 days · 3–5 days transit", price: "Included" },
                { id: "priority" as const, title: "Priority dispatch", desc: "Moves your order to the front of the batch", price: `+ ₹${PRIORITY_FEE}` },
              ].map((d) => (
                <button type="button" key={d.id} onClick={() => setValue("delivery", d.id)} aria-pressed={delivery === d.id} className={cn("flex items-center gap-4 border p-4 text-left transition-all duration-300", delivery === d.id ? "border-ink bg-paper" : "border-ink/15 hover:border-ink/40")}>
                  <span className={cn("flex size-5 shrink-0 items-center justify-center rounded-full border", delivery === d.id ? "border-ink" : "border-ink/30")}>
                    {delivery === d.id && <motion.span layoutId="del-dot" className="size-2.5 rounded-full bg-ink" />}
                  </span>
                  <Truck className="size-5 shrink-0 stroke-[1.3] text-olive" />
                  <span className="flex-1">
                    <span className="block text-sm font-medium">{d.title}</span>
                    <span className="block text-xs text-taupe">{d.desc}</span>
                  </span>
                  <span className="text-sm">{d.price}</span>
                </button>
              ))}
            </div>
          </Step>

          <Step n={4} title="Payment">
            <div className="grid gap-3" role="radiogroup" aria-label="Payment method">
              {PAYMENT_METHODS.map((m) => (
                <button type="button" role="radio" aria-checked={payment === m.id} key={m.id} onClick={() => setValue("payment", m.id)} className={cn("flex items-center gap-4 border p-4 text-left transition-all duration-300", payment === m.id ? "border-ink bg-paper" : "border-ink/15 hover:border-ink/40")}>
                  <span className={cn("flex size-5 shrink-0 items-center justify-center rounded-full border", payment === m.id ? "border-ink" : "border-ink/30")}>
                    {payment === m.id && <motion.span layoutId="pay-dot" className="size-2.5 rounded-full bg-ink" />}
                  </span>
                  <span className="flex-1">
                    <span className="flex flex-wrap items-center gap-2 text-sm font-medium">
                      {m.title}
                      {m.badge && <span className="bg-beige/40 px-2 py-0.5 text-[11px] tracking-[0.18em] text-ink uppercase">{m.badge}</span>}
                    </span>
                    <span className="block text-xs text-taupe">{m.desc}</span>
                  </span>
                  <span className="flex gap-1.5 text-olive">
                    {m.icons.map((I, k) => (
                      <I key={k} className="size-5 stroke-[1.3]" />
                    ))}
                  </span>
                </button>
              ))}
            </div>
            <AnimatePresence mode="wait">
              <motion.p key={payment} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-4 flex gap-2.5 bg-sand/70 p-4 text-xs leading-relaxed text-ink/75">
                <Info className="mt-0.5 size-4 shrink-0 text-olive" />
                {payment === "razorpay"
                  ? "You'll be redirected to Razorpay's secure checkout to complete payment. Online payments are being connected — no card details are ever entered or stored on this site."
                  : "Our team will call to confirm your order before dispatch. Please keep exact change ready."}
              </motion.p>
            </AnimatePresence>
          </Step>

          <div className="border-t border-ink/10 pt-8">
            <LuxeButton type="submit" size="lg" full disabled={formState.isSubmitting}>
              {formState.isSubmitting ? (
                <span className="inline-flex items-center gap-3">
                  <motion.span className="size-3.5 rounded-full border-2 border-current border-t-transparent" animate={{ rotate: 360 }} transition={{ duration: 0.8, repeat: Infinity, ease: "linear" }} />
                  Placing order…
                </span>
              ) : (
                <>
                  <Lock /> {payment === "cod" ? "Place order" : "Pay"} · {formatPrice(totals.total + extra)}
                </>
              )}
            </LuxeButton>
            <p className="mt-4 text-center text-xs leading-relaxed text-taupe">
              <ShieldCheck className="mr-1.5 inline size-3.5 align-[-2px]" /> By placing your order you agree to our{" "}
              <Link href="/terms" className="link-underline text-ink">Terms</Link> &amp; <Link href="/returns" className="link-underline text-ink">Return Policy</Link>.
            </p>
          </div>
        </form>

        <aside className="min-w-0 lg:col-span-5" aria-label="Order summary">
          <div className="space-y-4 lg:sticky lg:top-[calc(var(--header-h)+1.5rem)]">
            <div className="bg-paper p-6 sm:p-8">
              <p className="eyebrow mb-4 text-taupe">In your bag</p>
              <ul className="max-h-72 space-y-4 overflow-y-auto pr-1">
                {items.map((i) => (
                  <li key={i.key} className="flex items-center gap-4">
                    <div className="relative h-20 w-15 shrink-0 overflow-hidden bg-sand">
                      <Image src={i.image} alt={i.name} fill sizes="60px" className="object-cover" />
                      <span className="absolute -top-0 -right-0 flex size-5 items-center justify-center bg-ink text-[11px] text-ivory">{i.quantity}</span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm">{i.name}</p>
                      <p className="text-xs text-taupe">Size {i.size} · {i.color}</p>
                    </div>
                    <p className="text-sm tabular-nums">{formatPrice(i.price * i.quantity)}</p>
                  </li>
                ))}
              </ul>
              {extra > 0 && (
                <div className="mt-5 space-y-1 border-t border-ink/10 pt-4 text-xs text-taupe">
                  {delivery === "priority" && <p className="flex justify-between"><span>Priority dispatch</span><span>+ ₹{PRIORITY_FEE}</span></p>}
                  {payment === "cod" && <p className="flex justify-between"><span>COD handling</span><span>+ ₹{COD_FEE}</span></p>}
                </div>
              )}
            </div>
            <OrderSummary cta={false} />
          </div>
        </aside>
      </div>

      <Dialog open={!!result} onOpenChange={(o) => !o && setResult(null)}>
        <DialogContent className="max-w-[calc(100%-2rem)] rounded-none bg-ivory p-8 text-center sm:max-w-md">
          <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 260, damping: 18 }} className="mx-auto flex size-16 items-center justify-center rounded-full bg-olive text-ivory">
            <Info className="size-7" />
          </motion.div>
          <DialogHeader className="items-center">
            <DialogTitle className="mt-2 font-display text-3xl font-medium">Almost there</DialogTitle>
            <DialogDescription className="text-sm leading-relaxed">
              Your details look perfect. {result?.payment === "razorpay" ? "Razorpay checkout" : "Order placement"} will open here once the secure payments &amp; orders backend is connected. You have not been charged.
            </DialogDescription>
          </DialogHeader>
          <p className="eyebrow text-taupe">Draft reference · {result?.reference}</p>
          <div className="mt-2 grid gap-3">
            <LuxeButton onClick={() => { setResult(null); toast("Your bag has been kept for you"); }}>Back to checkout</LuxeButton>
            <LuxeLink href="/shop" variant="link" className="justify-center">Continue shopping</LuxeLink>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

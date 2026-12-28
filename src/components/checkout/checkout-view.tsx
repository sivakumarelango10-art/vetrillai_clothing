"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { AnimatePresence, motion } from "motion/react";
import { AlertCircle, Banknote, Check, CreditCard, Info, Lock, ShieldCheck, Smartphone, Truck } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { useSettings } from "@/cms/client/site-context";
import { formatPrice } from "@/lib/format";
import { payForOrder } from "@/lib/razorpay-checkout";
import { addressSchema, emailField } from "@/lib/schemas";
import { cn } from "@/lib/utils";
import { call, showError } from "@/lib/call";
import { placeOrderAction } from "@/server/actions/shop";
import { useCart } from "@/stores/cart";
import { useUI } from "@/stores/ui";
import type { Address, CurrentUser } from "@/types";
import { OrderSummary } from "../cart/cart-page";
import { basketOf, useBag, useQuote } from "../cart/use-bag";
import { Field, INDIAN_STATES, SelectField } from "../forms/field";
import { EASE } from "../motion/reveal";
import { LuxeButton, LuxeLink } from "../shared/luxe-button";

const schema = addressSchema.extend({
  email: emailField,
  delivery: z.enum(["standard", "priority"]),
  payment: z.enum(["razorpay", "cod"]),
  saveAddress: z.boolean(),
});
type Input = z.input<typeof schema>;
type Values = z.output<typeof schema>;

const addressFields = ({ fullName, phone, line1, line2, city, state, pincode }: Address) => ({ fullName, phone, line1, line2, city, state, pincode });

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

export function CheckoutView({ user, addresses, onlinePayment }: { user: CurrentUser; addresses: Address[]; onlinePayment: boolean }) {
  const router = useRouter();
  const hydrated = useUI((s) => s.hydrated);
  const items = useBag();
  const { commerce, payments, store } = useSettings();
  const [placed, setPlaced] = useState<"" | "pay" | "done">("");
  // The same key is sent again if a request is retried, so one bag can't become two orders.
  const attempt = useRef({ key: "", basket: "" });
  const onlineMethods = [payments.upi && "UPI", payments.cards && "cards", payments.netbanking && "net banking", payments.wallets && "wallets"].filter(Boolean).join(", ");
  const COD_FEE = commerce.codFee;
  const PRIORITY_FEE = commerce.priorityFee;
  const PAYMENT_METHODS = [
    ...(onlinePayment ? [{ id: "razorpay" as const, title: "Pay online with Razorpay", desc: onlineMethods.charAt(0).toUpperCase() + onlineMethods.slice(1), icons: [Smartphone, CreditCard] }] : []),
    ...(commerce.codEnabled ? [{ id: "cod" as const, title: "Cash on Delivery", desc: COD_FEE ? `Pay when your order arrives · ₹${COD_FEE} handling fee` : "Pay when your order arrives", icons: [Banknote] }] : []),
  ];

  const first = addresses.find((a) => a.isDefault) ?? addresses[0];
  const { register, handleSubmit, control, setValue, formState } = useForm<Input, unknown, Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      delivery: "standard",
      payment: onlinePayment ? "razorpay" : "cod",
      email: user.email,
      saveAddress: true,
      ...(first ? addressFields(first) : { fullName: user.fullName, phone: user.phone, line1: "", line2: "", city: "", state: "", pincode: "" }),
    },
  });
  const payment = useWatch({ control, name: "payment" });
  const delivery = useWatch({ control, name: "delivery" });
  const current = useWatch({ control, name: ["line1", "pincode"] });
  const e = formState.errors;
  const price = useQuote(items, delivery, payment);
  const extra = price.totals.fees;

  const fill = (a: Address) => Object.entries(addressFields(a)).forEach(([k, v]) => setValue(k as keyof Input, v, { shouldValidate: true }));

  const onSubmit = async (v: Values) => {
    if (!price.quote) {
      toast.error(price.problem || "One moment, we're still checking the price.");
      return;
    }
    const { email, delivery, payment, saveAddress, ...address } = v;
    const request = { items: basketOf(items), coupon: useCart.getState().coupon?.code ?? "", delivery, payment };
    const basket = JSON.stringify(request);
    if (attempt.current.basket !== basket) attempt.current = { key: crypto.randomUUID(), basket };
    const res = await call(placeOrderAction({ ...request, key: attempt.current.key, email, address, saveAddress, expectedTotal: price.quote.total }));
    if (!res.ok) {
      // The order carries a key, so sending it again after a dropped connection can't create a second one.
      showError(res, res.code === "NETWORK_ERROR" || res.code === "REQUEST_TIMEOUT" ? "Press the button again. You won't be charged twice." : undefined);
      router.refresh();
      return;
    }
    const page = `/account/orders/${res.data.id}`;
    setPlaced(res.data.payment === "razorpay" ? "pay" : "done");
    useCart.getState().clear();
    if (res.data.payment === "razorpay") {
      const paid = await payForOrder(res.data.id, store);
      if (paid.status === "paid") toast.success("Payment received", { description: `Thank you. Order ${res.data.number} is confirmed.` });
      else if (paid.status === "checking") toast("We're checking your payment", { description: "Your order page updates as soon as it's confirmed." });
      else toast.error(paid.message, { description: "Your order is saved. You can pay from this page." });
    } else toast.success("Thank you for your order", { description: `Order ${res.data.number} is with our team.` });
    router.push(page);
  };

  if (placed) {
    return (
      <div className="container-luxe flex flex-col items-center py-28 text-center" role="status">
        <motion.span className="size-8 rounded-full border-2 border-olive border-t-transparent" animate={{ rotate: 360 }} transition={{ duration: 0.8, repeat: Infinity, ease: "linear" }} />
        <h1 className="display-md mt-6">{placed === "pay" ? "Opening secure payment" : "Order placed"}</h1>
        <p className="mt-3 max-w-sm text-sm text-taupe">{placed === "pay" ? "Complete the payment in Razorpay's window. Please keep this page open." : "Taking you to your order…"}</p>
      </div>
    );
  }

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
            <li key={s} aria-current={i === 1 ? "step" : undefined} className="flex items-center gap-3">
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
        <form method="post" onSubmit={(e) => void handleSubmit(onSubmit)(e)} noValidate className="min-w-0 lg:col-span-7" aria-label="Checkout form">
          <Step n={1} title="Contact">
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Email" type="email" autoComplete="email" placeholder="you@example.com" hint="For your order confirmation" error={e.email?.message} {...register("email")} />
              <Field label="Mobile number" type="tel" inputMode="numeric" autoComplete="tel-national" placeholder="98765 43210" maxLength={10} error={e.phone?.message} hint="So the courier can reach you" {...register("phone")} />
            </div>
          </Step>

          <Step n={2} title="Shipping address">
            {addresses.length > 0 && (
              <div className="mb-6 flex flex-wrap gap-2" role="group" aria-label="Saved addresses">
                {addresses.map((a) => {
                  const on = current[0] === a.line1 && current[1] === a.pincode;
                  return (
                    <button key={a.id} type="button" onClick={() => fill(a)} aria-pressed={on} className={cn("min-h-11 border px-4 py-2 text-left text-sm transition-colors", on ? "border-ink bg-paper" : "border-ink/15 hover:border-ink/40")}>
                      <span className="block font-medium">{a.label}</span>
                      <span className="block text-xs text-taupe">{a.city} {a.pincode}</span>
                    </button>
                  );
                })}
              </div>
            )}
            <div className="grid gap-5 sm:grid-cols-2">
              <Field containerClassName="sm:col-span-2" label="Full name" autoComplete="name" error={e.fullName?.message} {...register("fullName")} />
              <Field containerClassName="sm:col-span-2" label="Address" autoComplete="address-line1" placeholder="House no., building, street" error={e.line1?.message} {...register("line1")} />
              <Field containerClassName="sm:col-span-2" label="Apartment, landmark (optional)" autoComplete="address-line2" {...register("line2")} />
              <Field label="City" autoComplete="address-level2" error={e.city?.message} {...register("city")} />
              <SelectField label="State" options={INDIAN_STATES} error={e.state?.message} {...register("state")} />
              <Field label="PIN code" inputMode="numeric" autoComplete="postal-code" maxLength={6} error={e.pincode?.message} {...register("pincode")} />
              <label className="flex min-h-11 items-center gap-3 self-end text-sm text-ink/80">
                <input type="checkbox" className="size-5 accent-[var(--color-olive)]" {...register("saveAddress")} /> Save for next time
              </label>
            </div>
          </Step>

          <Step n={3} title="Delivery">
            <div className="grid gap-3">
              {[
                { id: "standard" as const, title: "Standard", desc: commerce.dispatchText, price: "Included" },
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
              {!PAYMENT_METHODS.length && <p className="border border-ink/15 p-4 text-sm text-taupe">We can&apos;t take orders online just now. Please contact us to order.</p>}
            </div>
            <AnimatePresence mode="wait">
              <motion.p key={payment} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-4 flex gap-2.5 bg-sand/70 p-4 text-xs leading-relaxed text-ink/75">
                <Info className="mt-0.5 size-4 shrink-0 text-olive" />
                {payment === "razorpay"
                  ? "Razorpay's secure window opens to complete your payment. Your card details go straight to Razorpay and never reach this site."
                  : "Our team will call to confirm your order before dispatch. Please keep exact change ready."}
              </motion.p>
            </AnimatePresence>
          </Step>

          <div className="border-t border-ink/10 pt-8">
            {price.problem && (
              <p role="alert" className="mb-5 flex items-start gap-2.5 border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
                <AlertCircle className="mt-0.5 size-4 shrink-0" /> {price.problem}
              </p>
            )}
            <LuxeButton type="submit" size="lg" full disabled={formState.isSubmitting || !price.quote || !PAYMENT_METHODS.length}>
              {formState.isSubmitting ? (
                <span className="inline-flex items-center gap-3">
                  <motion.span className="size-3.5 rounded-full border-2 border-current border-t-transparent" animate={{ rotate: 360 }} transition={{ duration: 0.8, repeat: Infinity, ease: "linear" }} />
                  Placing order…
                </span>
              ) : (
                <>
                  <Lock /> {payment === "cod" ? "Place order" : "Pay"} · {formatPrice(price.totals.total)}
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
                      <p className="text-xs text-taupe">Size {i.size}{i.color !== "Default" && ` · ${i.color}`}</p>
                      {i.available < i.quantity && <p className="text-xs text-destructive">{i.available ? `Only ${i.available} left` : "Sold out"}</p>}
                    </div>
                    <p className="text-sm tabular-nums">{formatPrice(i.price * i.quantity)}</p>
                  </li>
                ))}
              </ul>
              {extra > 0 && (
                <div className="mt-5 space-y-1 border-t border-ink/10 pt-4 text-xs text-taupe">
                  {delivery === "priority" && <p className="flex justify-between"><span>Priority dispatch</span><span>+ ₹{PRIORITY_FEE}</span></p>}
                  {payment === "cod" && COD_FEE > 0 && <p className="flex justify-between"><span>COD handling</span><span>+ ₹{COD_FEE}</span></p>}
                </div>
              )}
            </div>
            <OrderSummary cta={false} price={price} />
          </div>
        </aside>
      </div>
    </div>
  );
}

"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { motion } from "motion/react";
import { AlertCircle, ArrowLeft, ArrowRight, Banknote, Check, CreditCard, Info, Lock, ShieldCheck, Smartphone, Truck, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useForm, useWatch, type Control } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { useSettings } from "@/cms/client/site-context";
import { formatPrice } from "@/lib/format";
import { INDIAN_STATES } from "@/lib/pincode";
import { payForOrder } from "@/lib/razorpay-checkout";
import { addressSchema, emailField } from "@/lib/schemas";
import { cn } from "@/lib/utils";
import { call, showError } from "@/lib/call";
import { placeOrderAction } from "@/server/actions/shop";
import { useCart } from "@/stores/cart";
import { useUI } from "@/stores/ui";
import type { Address, CurrentUser } from "@/types";
import { OrderSummary } from "../cart/cart-page";
import { StockNote } from "../cart/cart-parts";
import { basketOf, useBag, useQuote, type BagItem } from "../cart/use-bag";
import { Field, SelectField } from "../forms/field";
import { usePincode } from "../forms/use-pincode";
import { EASE } from "../motion/reveal";
import { LuxeButton, LuxeLink } from "../shared/luxe-button";
import { QuantityStepper } from "../shared/quantity-stepper";

const schema = addressSchema.extend({
  email: emailField,
  delivery: z.enum(["standard", "priority"]),
  payment: z.enum(["razorpay", "cod"]),
  saveAddress: z.boolean(),
});
type Input = z.input<typeof schema>;
type Values = z.output<typeof schema>;

/* One after the other. The step is part of the address, so signing in, reloading and the back button keep it. */
const STEPS = [
  { id: "details", label: "Details", title: "Your details" },
  { id: "payment", label: "Payment", title: "Delivery and payment" },
  { id: "review", label: "Review", title: "Review your order" },
] as const;
const [DETAILS, PAYMENT, REVIEW] = [0, 1, 2];

/* What was entered so far: for this browser tab, and only for the customer who entered it. */
const SAVED = "vetrillai-checkout";
const savedSchema = z.object({ userId: z.string(), values: schema, reached: z.number().int().min(DETAILS).max(REVIEW) });
type Saved = z.infer<typeof savedSchema>;

function readSaved(userId: string): Saved | null {
  try {
    const saved = savedSchema.safeParse(JSON.parse(sessionStorage.getItem(SAVED) ?? "null"));
    return saved.success && saved.data.userId === userId ? saved.data : null;
  } catch {
    // Storage is turned off or holds something else: start with the saved address.
    return null;
  }
}
function keepSaved(value: Saved | null) {
  try {
    if (value) sessionStorage.setItem(SAVED, JSON.stringify(value));
    else sessionStorage.removeItem(SAVED);
  } catch {
    // Without storage the checkout still works; it only starts again after a reload.
  }
}

const addressFields = ({ fullName, phone, line1, line2, city, state, pincode }: Address) => ({ fullName, phone, line1, line2, city, state, pincode });

const CHANGE = "inline-flex min-h-11 shrink-0 items-center text-sm text-ink underline underline-offset-4 hover:text-olive";

function Part({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="border-t border-ink/10 py-8 first:border-t-0 first:pt-0">
      <div className="mb-5 flex items-center justify-between gap-4">
        <h3 className="font-display text-2xl">{title}</h3>
        {action}
      </div>
      {children}
    </section>
  );
}

function Progress({ step, reached, onGo }: { step: number; reached: number; onGo: (step: number) => void }) {
  const dot = "flex size-5 shrink-0 items-center justify-center rounded-full text-[11px]";
  return (
    <ol className="flex w-full items-center justify-between gap-1.5 text-xs text-taupe sm:w-auto sm:gap-3" aria-label="Checkout progress">
      <li>
        <Link href="/cart" className="flex min-h-11 items-center gap-1.5 text-ink hover:underline sm:gap-2">
          <span className={cn(dot, "bg-olive text-ivory")}>
            <Check className="size-3" />
          </span>
          Bag
        </Link>
      </li>
      {STEPS.map((s, i) => (
        <li key={s.id} aria-current={i === step ? "step" : undefined} className="flex items-center gap-1.5 sm:gap-3">
          <span aria-hidden className="h-px w-2 bg-ink/20 sm:w-6" />
          <button type="button" disabled={i > reached || i === step} onClick={() => onGo(i)} className={cn("flex min-h-11 items-center gap-1.5 enabled:hover:underline sm:gap-2", i <= reached && "text-ink", i === step && "font-semibold")}>
            <span className={cn(dot, i < step ? "bg-olive text-ivory" : i === step ? "border border-ink" : "border border-ink/20")}>{i < step ? <Check className="size-3" /> : i + 2}</span>
            {s.label}
          </button>
        </li>
      ))}
    </ol>
  );
}

function Choice({ on, dot, onClick, title, desc, children, icon }: { on: boolean; dot: string; onClick: () => void; title: string; desc: string; children: React.ReactNode; icon?: React.ReactNode }) {
  return (
    <button type="button" role="radio" aria-checked={on} onClick={onClick} className={cn("flex items-center gap-4 border p-4 text-left transition-all duration-300", on ? "border-ink bg-paper" : "border-ink/15 hover:border-ink/40")}>
      <span className={cn("flex size-5 shrink-0 items-center justify-center rounded-full border", on ? "border-ink" : "border-ink/30")}>{on && <motion.span layoutId={dot} className="size-2.5 rounded-full bg-ink" />}</span>
      {icon}
      <span className="flex-1">
        <span className="block text-sm font-medium">{title}</span>
        <span className="block text-xs text-taupe">{desc}</span>
      </span>
      {children}
    </button>
  );
}

function BagLine({ item, children }: { item: BagItem; children: React.ReactNode }) {
  return (
    <li className="flex items-start gap-4">
      <div className="relative h-20 w-15 shrink-0 overflow-hidden bg-sand">
        <Image src={item.image} alt="" fill sizes="60px" className="object-cover" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-sm break-words">{item.name}</p>
        <p className="mt-0.5 text-xs text-taupe">
          Size {item.size}
          {item.color !== "Default" && ` · ${item.color}`}
        </p>
        <StockNote item={item} />
        {children}
      </div>
    </li>
  );
}

const Spinner = ({ className }: { className: string }) => (
  <motion.span className={cn("rounded-full border-2", className, "border-t-transparent")} animate={{ rotate: 360 }} transition={{ duration: 0.8, repeat: Infinity, ease: "linear" }} />
);

function DeliverTo({ control }: { control: Control<Input, unknown, Values> }) {
  const [fullName, line1, line2, city, state, pincode, phone, email] = useWatch({ control, name: ["fullName", "line1", "line2", "city", "state", "pincode", "phone", "email"] });
  return (
    <address className="text-sm leading-relaxed break-words text-ink/80 not-italic">
      <span className="font-medium text-ink">{fullName}</span>
      <br />
      {line1}
      {line2 && <>, {line2}</>}
      <br />
      {city}, {state} {pincode}
      <br />
      +91 {phone} · {email}
    </address>
  );
}

type Placed = "" | "pay" | "done";
interface Props {
  user: CurrentUser;
  addresses: Address[];
  onlinePayment: boolean;
}

export function CheckoutView(props: Props) {
  const hydrated = useUI((s) => s.hydrated);
  const items = useBag();
  const [placed, setPlaced] = useState<Placed>("");

  if (placed) {
    return (
      <div className="container-luxe flex flex-col items-center py-28 text-center" role="status">
        <Spinner className="size-8 border-olive" />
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

  return <CheckoutSteps {...props} items={items} onPlaced={setPlaced} />;
}

/** Starts once the browser's bag is known, so it can go on with what was entered before. */
function CheckoutSteps({ user, addresses, onlinePayment, items, onPlaced }: Props & { items: BagItem[]; onPlaced: (p: Placed) => void }) {
  const router = useRouter();
  const updateQuantity = useCart((s) => s.updateQuantity);
  const removeItem = useCart((s) => s.removeItem);
  const { commerce, payments, store } = useSettings();
  // The same key is sent again if a request is retried, so one bag can't become two orders.
  const attempt = useRef({ key: "", basket: "" });
  const onlineMethods = [payments.upi && "UPI", payments.cards && "cards", payments.netbanking && "net banking", payments.wallets && "wallets"].filter(Boolean).join(", ");
  const methods = [
    ...(onlinePayment ? [{ id: "razorpay" as const, title: payments.upi ? "UPI or online payment" : "Online payment", desc: `${onlineMethods.charAt(0).toUpperCase() + onlineMethods.slice(1)} · through Razorpay`, icons: [Smartphone, CreditCard] }] : []),
    ...(commerce.codEnabled ? [{ id: "cod" as const, title: "Cash on Delivery", desc: commerce.codFee ? `Pay when your order arrives · ${formatPrice(commerce.codFee)} handling fee` : "Pay when your order arrives", icons: [Banknote] }] : []),
  ];
  const deliveries = [
    { id: "standard" as const, title: "Standard", desc: commerce.dispatchText, price: "Included" },
    { id: "priority" as const, title: "Priority dispatch", desc: "Moves your order to the front of the batch", price: `+ ${formatPrice(commerce.priorityFee)}` },
  ];

  const [saved] = useState(() => readSaved(user.id));
  const first = addresses.find((a) => a.isDefault) ?? addresses[0];
  const { register, handleSubmit, control, setValue, getValues, trigger, formState } = useForm<Input, unknown, Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      delivery: "standard",
      email: user.email,
      saveAddress: true,
      ...(first ? addressFields(first) : { fullName: user.fullName, phone: user.phone, line1: "", line2: "", city: "", state: "", pincode: "" }),
      ...saved?.values,
      // A method that isn't offered (any more) is never chosen.
      payment: methods.find((m) => m.id === saved?.values.payment)?.id ?? methods[0]?.id ?? "cod",
    },
  });
  const [reached, setReached] = useState<number>(saved?.reached ?? DETAILS);
  const asked = useSearchParams().get("step");
  // Nobody gets past a step that isn't finished, whatever the address says.
  const step = Math.min(reached, Math.max(DETAILS, STEPS.findIndex((s) => s.id === asked)));
  const heading = useRef<HTMLHeadingElement>(null);
  const shown = useRef(step);
  useEffect(() => {
    if (shown.current === step) return;
    shown.current = step;
    window.scrollTo({ top: 0, behavior: "instant" });
    heading.current?.focus({ preventScroll: true });
  }, [step]);

  const payment = useWatch({ control, name: "payment" });
  const delivery = useWatch({ control, name: "delivery" });
  const current = useWatch({ control, name: ["line1", "pincode"] });
  const e = formState.errors;
  const price = useQuote(items, delivery, payment);
  const fees = [
    { label: "Priority dispatch", amount: delivery === "priority" ? commerce.priorityFee : 0 },
    { label: "Cash on Delivery handling", amount: payment === "cod" ? commerce.codFee : 0 },
  ];
  const method = methods.find((m) => m.id === payment);

  const pincode = usePincode((place) => {
    setValue("city", place.district, { shouldValidate: true });
    setValue("state", place.state, { shouldValidate: true });
  });
  const fill = (a: Address) => {
    void pincode.lookUp("");
    Object.entries(addressFields(a)).forEach(([k, v]) => setValue(k as keyof Input, v, { shouldValidate: true }));
  };
  const goTo = (to: number) => {
    // A late answer must not change an address the customer has already gone on with.
    void pincode.lookUp("");
    const furthest = Math.max(reached, to);
    const values = schema.safeParse(getValues());
    if (values.success) keepSaved({ userId: user.id, values: values.data, reached: furthest });
    setReached(furthest);
    window.history.pushState(null, "", to === DETAILS ? "/checkout" : `/checkout?step=${STEPS[to].id}`);
  };

  const next = async () => {
    if (step === DETAILS && !(await trigger(["email", "phone", "fullName", "line1", "line2", "city", "state", "pincode"], { shouldFocus: true }))) return;
    goTo(Math.min(step + 1, REVIEW));
  };

  const placeOrder = async (v: Values) => {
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
    onPlaced(res.data.payment === "razorpay" ? "pay" : "done");
    keepSaved(null);
    useCart.getState().clear();
    if (res.data.payment === "razorpay") {
      const paid = await payForOrder(res.data.id, store);
      if (paid.status === "paid") toast.success("Payment received", { description: `Thank you. Order ${res.data.number} is confirmed.` });
      else if (paid.status === "checking") toast("We're checking your payment", { description: "Your order page updates as soon as it's confirmed." });
      else toast.error(paid.message, { description: "Your order is saved. You can pay from this page." });
    } else toast.success("Thank you for your order", { description: `Order ${res.data.number} is with our team.` });
    router.push(page);
  };
  // Something in an earlier step is no longer right: that step shows what.
  const fixDetails = () => goTo(DETAILS);

  const submit = (ev: React.FormEvent<HTMLFormElement>) => {
    if (step === REVIEW) return void handleSubmit(placeOrder, fixDetails)(ev);
    ev.preventDefault();
    void next();
  };
  return (
    <div className="container-luxe pt-10 pb-24 lg:pt-14">
      <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow text-olive">Secure checkout</p>
          <h1 className="display-lg mt-3">Checkout</h1>
        </div>
        <Progress step={step} reached={reached} onGo={goTo} />
      </div>

      <div className="grid gap-12 lg:grid-cols-12 lg:gap-16">
        <form id="checkout" method="post" onSubmit={submit} noValidate className="min-w-0 lg:col-span-7" aria-label="Checkout form">
          <motion.div key={step} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, ease: EASE }}>
            <h2 ref={heading} tabIndex={-1} className="mb-6 font-display text-[2rem] leading-tight outline-none">
              {STEPS[step].title}
            </h2>

            {step === DETAILS && (
              <>
                <Part title="Contact">
                  <div className="grid gap-5 sm:grid-cols-2">
                    <Field label="Email" type="email" autoComplete="email" placeholder="you@example.com" hint="For your order confirmation" error={e.email?.message} {...register("email")} />
                    <Field label="Mobile number" type="tel" inputMode="numeric" autoComplete="tel-national" placeholder="98765 43210" maxLength={10} error={e.phone?.message} hint="So the courier can reach you" {...register("phone")} />
                  </div>
                </Part>
                <Part title="Shipping address">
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
                    <Field containerClassName="sm:col-span-2" label="Apartment, landmark (optional)" autoComplete="address-line2" error={e.line2?.message} {...register("line2")} />
                    <Field label="PIN code" inputMode="numeric" autoComplete="postal-code" maxLength={6} hint={pincode.hint || "We fill in your district and state"} error={e.pincode?.message} {...register("pincode", { onChange: (ev) => void pincode.lookUp(ev.target.value) })} />
                    <Field label="City / District" autoComplete="address-level2" error={e.city?.message} {...register("city")} />
                    <SelectField label="State" options={INDIAN_STATES} error={e.state?.message} {...register("state")} />
                    <label className="flex min-h-11 items-center gap-3 self-end text-sm text-ink/80">
                      <input type="checkbox" className="size-5 accent-[var(--color-olive)]" {...register("saveAddress")} /> Save for next time
                    </label>
                  </div>
                </Part>
              </>
            )}

            {step === PAYMENT && (
              <>
                <Part title="Delivery">
                  <div className="grid gap-3" role="radiogroup" aria-label="Delivery">
                    {deliveries.map((d) => (
                      <Choice key={d.id} dot="del-dot" on={delivery === d.id} onClick={() => setValue("delivery", d.id)} title={d.title} desc={d.desc} icon={<Truck className="size-5 shrink-0 stroke-[1.3] text-olive" />}>
                        <span className="text-sm">{d.price}</span>
                      </Choice>
                    ))}
                  </div>
                </Part>
                <Part title="Payment method">
                  <div className="grid gap-3" role="radiogroup" aria-label="Payment method">
                    {methods.map((m) => (
                      <Choice key={m.id} dot="pay-dot" on={payment === m.id} onClick={() => setValue("payment", m.id)} title={m.title} desc={m.desc}>
                        <span className="flex gap-1.5 text-olive">
                          {m.icons.map((I, k) => (
                            <I key={k} className="size-5 stroke-[1.3]" />
                          ))}
                        </span>
                      </Choice>
                    ))}
                  </div>
                  {method ? (
                    <p className="mt-4 flex gap-2.5 bg-sand/70 p-4 text-xs leading-relaxed text-ink/75">
                      <Info className="mt-0.5 size-4 shrink-0 text-olive" />
                      {payment === "razorpay"
                        ? "You pay after confirming your order, in Razorpay's secure window. Your payment details go straight to Razorpay and never reach this site."
                        : "Our team will call to confirm your order before dispatch. Please keep exact change ready."}
                    </p>
                  ) : (
                    <p className="border border-ink/15 p-4 text-sm text-taupe">
                      We can&apos;t take orders online just now.{" "}
                      <a href={store.whatsapp} target="_blank" rel="noreferrer" className="text-ink underline underline-offset-4">
                        Order on WhatsApp
                      </a>
                    </p>
                  )}
                </Part>
              </>
            )}

            {step === REVIEW && (
              <>
                <Part title="Your pieces" action={<Link href="/cart" className={CHANGE}>Edit bag</Link>}>
                  <ul className="space-y-5" aria-label="Products in this order">
                    {items.map((i) => (
                      <BagLine key={i.key} item={i}>
                        <div className="mt-2 flex flex-wrap items-baseline justify-between gap-x-4 text-sm tabular-nums">
                          <span className="text-ink/75">
                            Qty {i.quantity} × {formatPrice(i.price)}
                            {i.compareAt !== undefined && <s className="ml-2 text-xs text-taupe">{formatPrice(i.compareAt)}</s>}
                          </span>
                          <span className="font-medium">{formatPrice(i.price * i.quantity)}</span>
                        </div>
                      </BagLine>
                    ))}
                  </ul>
                </Part>
                <Part title="Deliver to" action={<button type="button" onClick={() => goTo(DETAILS)} className={CHANGE}>Change<span className="sr-only"> address</span></button>}>
                  <DeliverTo control={control} />
                </Part>
                <Part title="Delivery and payment" action={<button type="button" onClick={() => goTo(PAYMENT)} className={CHANGE}>Change<span className="sr-only"> delivery and payment</span></button>}>
                  <dl className="grid gap-4 text-sm sm:grid-cols-2">
                    <div>
                      <dt className="text-taupe">Delivery</dt>
                      <dd className="mt-1 font-medium">{deliveries.find((d) => d.id === delivery)?.title}</dd>
                      <dd className="text-xs text-taupe">{commerce.dispatchText}</dd>
                    </div>
                    <div>
                      <dt className="text-taupe">Payment method</dt>
                      <dd className="mt-1 font-medium">{method?.title ?? "Not available"}</dd>
                      <dd className="text-xs text-taupe">{payment === "cod" ? "You pay the courier in cash" : "Razorpay opens after you confirm"}</dd>
                    </div>
                  </dl>
                </Part>
              </>
            )}

            <div className="flex flex-col-reverse gap-3 border-t border-ink/10 pt-8 sm:flex-row sm:items-center sm:justify-between">
              {step === DETAILS ? (
                <LuxeLink href="/cart" variant="link" className="justify-center">
                  <ArrowLeft /> Back to bag
                </LuxeLink>
              ) : (
                <LuxeButton type="button" variant="link" onClick={() => goTo(step - 1)} disabled={formState.isSubmitting}>
                  <ArrowLeft /> Back to {STEPS[step - 1].label.toLowerCase()}
                </LuxeButton>
              )}
              {step !== REVIEW && (
                <LuxeButton type="submit" size="lg" disabled={step === PAYMENT && !method}>
                  {step === DETAILS ? "Continue to payment" : "Continue to review"} <ArrowRight />
                </LuxeButton>
              )}
            </div>
          </motion.div>
        </form>

        <aside className="min-w-0 lg:col-span-5" aria-label="Order summary">
          <div className="space-y-4 lg:sticky lg:top-[calc(var(--header-h)+1.5rem)]">
            {step !== REVIEW && (
              <div className="bg-paper p-6 sm:p-8">
                <p className="eyebrow mb-4 text-taupe">In your bag</p>
                <ul className="max-h-96 space-y-4 overflow-y-auto pr-1">
                  {items.map((i) => (
                    <BagLine key={i.key} item={i}>
                      <div className="mt-2 flex items-center justify-between gap-3">
                        {i.available > 0 ? (
                          <QuantityStepper size="sm" label={`Quantity of ${i.name}`} value={i.quantity} available={i.available} onChange={(v) => updateQuantity(i.key, v, i.available)} />
                        ) : (
                          <button type="button" onClick={() => removeItem(i.key)} className="inline-flex min-h-11 items-center gap-1.5 text-xs text-destructive underline-offset-4 hover:underline">
                            <X className="size-3.5" /> Remove
                          </button>
                        )}
                        <p className="text-sm tabular-nums">{formatPrice(i.price * i.quantity)}</p>
                      </div>
                    </BagLine>
                  ))}
                </ul>
              </div>
            )}
            <OrderSummary cta={false} price={price} fees={fees}>
              {price.problem && (
                <p role="alert" className="mt-5 flex items-start gap-2.5 border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
                  <AlertCircle className="mt-0.5 size-4 shrink-0" /> {price.problem}
                </p>
              )}
              {step === REVIEW && (
                <>
                  <LuxeButton type="submit" form="checkout" size="lg" full className="mt-6" disabled={formState.isSubmitting || !price.quote || !method}>
                    {formState.isSubmitting ? (
                      <span className="inline-flex items-center gap-3">
                        <Spinner className="size-3.5 border-current" /> Placing order…
                      </span>
                    ) : (
                      <>
                        <Lock /> {payment === "cod" ? "Confirm order" : "Confirm and pay"} · {formatPrice(price.totals.total)}
                      </>
                    )}
                  </LuxeButton>
                  <p className="mt-4 text-center text-xs leading-relaxed text-taupe">
                    <ShieldCheck className="mr-1.5 inline size-3.5 align-[-2px]" /> By confirming you agree to our{" "}
                    <Link href="/terms" className="link-underline text-ink">Terms</Link> &amp; <Link href="/returns" className="link-underline text-ink">exchange and return policy</Link>.
                  </p>
                </>
              )}
            </OrderSummary>
          </div>
        </aside>
      </div>
    </div>
  );
}

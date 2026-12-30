"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { AnimatePresence, motion } from "motion/react";
import { Edit3, Home, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { isStaff } from "@/lib/admin-sections";
import { formatDate, formatPrice } from "@/lib/format";
import { call, leaveFor, showError } from "@/lib/call";
import { INDIAN_STATES } from "@/lib/pincode";
import { passwordField, profileSchema, savedAddressSchema } from "@/lib/schemas";
import { cn } from "@/lib/utils";
import { changePasswordAction } from "@/server/actions/auth";
import { defaultAddressAction, deleteAccountAction, deleteAddressAction, saveAddressAction, savePreferencesAction, saveProfileAction } from "@/server/actions/shop";
import { useWishlist } from "@/stores/wishlist";
import type { ActionResult, Address, CurrentUser, NotificationPreferences, OrderLine, OrderSummary } from "@/types";
import { Field, SelectField } from "../forms/field";
import { usePincode } from "../forms/use-pincode";
import { Counter } from "../motion/effects";
import { LuxeButton, LuxeLink } from "../shared/luxe-button";
import { ToggleSwitch } from "../shared/toggle-switch";
import { OrderCard } from "./order-ui";

type OrderCardData = OrderSummary & { items: OrderLine[] };

/** Runs a server action from a button or form: shows the problem, or returns the data. */
async function run<T>(p: Promise<ActionResult<T>>): Promise<{ data: T } | null> {
  const r = await call(p);
  if (r.ok) return { data: r.data };
  showError(r);
  return null;
}

/* ---------------------------- Overview ---------------------------- */
export function AccountOverview({ user, orders }: { user: CurrentUser; orders: OrderCardData[] }) {
  const router = useRouter();
  const wishCount = useWishlist((s) => s.ids.length);
  const [edit, setEdit] = useState(false);
  const { register, handleSubmit, formState, reset } = useForm<z.infer<typeof profileSchema>>({ resolver: zodResolver(profileSchema), values: { fullName: user.fullName, phone: user.phone } });
  const spent = orders.filter((o) => o.paymentStatus === "paid").reduce((s, o) => s + o.total, 0);

  const save = async (v: z.infer<typeof profileSchema>) => {
    if (!(await run(saveProfileAction(v)))) return;
    setEdit(false);
    toast.success("Profile updated");
    router.refresh();
  };

  return (
    <div className="space-y-10">
      <div className="grid grid-cols-3 gap-px border border-ink/10 bg-ink/10">
        {[
          { label: "Orders", value: orders.length },
          { label: "Wishlist", value: wishCount },
          { label: "Total spent", value: spent, money: true },
        ].map((s) => (
          <div key={s.label} className="bg-ivory p-5 sm:p-7">
            <p className="eyebrow text-[11px] text-taupe">{s.label}</p>
            <p className="mt-2 font-display text-3xl sm:text-4xl">{s.money ? <Counter value={s.value} format={(n) => formatPrice(Math.round(n))} /> : <Counter value={s.value} />}</p>
          </div>
        ))}
      </div>

      <section className="grid gap-6 md:grid-cols-2">
        <div className="border border-ink/10 p-6">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-2xl">Profile</h2>
            <button onClick={() => setEdit(true)} className="eyebrow -mr-2 inline-flex min-h-11 items-center gap-1.5 px-2 text-[11px] text-ink/70 hover:text-ink">
              <Edit3 className="size-3.5" /> Edit
            </button>
          </div>
          <dl className="mt-5 space-y-3 text-sm">
            {[
              ["Name", user.fullName || "—"],
              ["Email", user.email],
              ["Mobile", user.phone ? `+91 ${user.phone}` : "—"],
              ["Member since", formatDate(user.createdAt, { month: "long", year: "numeric" })],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4">
                <dt className="text-taupe">{k}</dt>
                <dd className="truncate text-right">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="flex flex-col justify-between bg-olive p-6 text-ivory">
          <div>
            <p className="eyebrow text-beige">Member perk</p>
            <p className="mt-3 font-display text-3xl leading-tight">Early access to every new batch.</p>
          </div>
          <LuxeLink href="/shop?sort=newest" variant="light" size="sm" className="mt-6 self-start">
            Shop new arrivals
          </LuxeLink>
        </div>
      </section>

      <section>
        <div className="mb-5 flex items-center justify-between">
          <h2 className="font-display text-2xl">Recent orders</h2>
          <Link href="/account/orders" className="eyebrow inline-flex min-h-11 items-center text-ink/70 hover:text-ink">View all</Link>
        </div>
        <div className="space-y-4">
          {orders.slice(0, 2).map((o) => (
            <OrderCard key={o.id} order={o} />
          ))}
          {!orders.length && <p className="border border-ink/10 p-6 text-sm text-taupe">You haven&apos;t placed an order yet.</p>}
        </div>
      </section>

      <Dialog open={edit} onOpenChange={(o) => { setEdit(o); if (!o) reset(); }}>
        <DialogContent className="max-w-[calc(100%-2rem)] rounded-none bg-ivory p-6 sm:max-w-lg sm:p-8">
          <DialogHeader>
            <DialogTitle className="font-display text-3xl font-medium">Edit profile</DialogTitle>
            <DialogDescription>Your email address is your sign-in and can&apos;t be changed here.</DialogDescription>
          </DialogHeader>
          <form method="post" onSubmit={handleSubmit(save)} noValidate className="grid gap-4 sm:grid-cols-2">
            <Field containerClassName="sm:col-span-2" label="Full name" autoComplete="name" error={formState.errors.fullName?.message} {...register("fullName")} />
            <Field containerClassName="sm:col-span-2" label="Mobile" type="tel" inputMode="numeric" autoComplete="tel-national" maxLength={10} error={formState.errors.phone?.message} {...register("phone")} />
            <LuxeButton type="submit" full className="sm:col-span-2" disabled={formState.isSubmitting}>
              {formState.isSubmitting ? "Saving…" : "Save changes"}
            </LuxeButton>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/* ----------------------------- Orders ----------------------------- */
export function OrdersList({ orders }: { orders: OrderCardData[] }) {
  const [tab, setTab] = useState<"all" | "active" | "delivered" | "cancelled">("all");
  const filtered = orders.filter((o) => (tab === "all" ? true : tab === "delivered" || tab === "cancelled" ? o.status === tab : !["delivered", "cancelled", "returned"].includes(o.status)));
  return (
    <div>
      <div className="mb-6 flex flex-wrap gap-x-1 gap-y-2 sm:gap-x-2">
        {(["all", "active", "delivered", "cancelled"] as const).map((t) => (
          <button key={t} type="button" aria-pressed={tab === t} onClick={() => setTab(t)} className={cn("relative min-h-11 px-4 py-2 text-sm capitalize transition-colors", tab === t ? "text-ivory" : "text-ink/70 hover:text-ink")}>
            {tab === t && <motion.span layoutId="orders-tab" className="absolute inset-0 rounded-full bg-ink" />}
            <span className="relative">{t}</span>
          </button>
        ))}
      </div>
      <motion.div layout className="space-y-4">
        <AnimatePresence mode="popLayout">
          {filtered.map((o) => (
            <motion.div key={o.id} layout initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.97 }}>
              <OrderCard order={o} />
            </motion.div>
          ))}
        </AnimatePresence>
        {!filtered.length && <p className="py-12 text-center text-sm text-taupe">No orders here yet.</p>}
      </motion.div>
    </div>
  );
}

/* ---------------------------- Addresses --------------------------- */
export function AddressBook({ initial }: { initial: Address[] }) {
  const [list, setList] = useState(initial);
  const [editing, setEditing] = useState<Address | "new" | null>(null);
  const { register, handleSubmit, formState, reset, setValue } = useForm<z.input<typeof savedAddressSchema>, unknown, z.output<typeof savedAddressSchema>>({ resolver: zodResolver(savedAddressSchema) });
  const [busy, start] = useTransition();
  const pincode = usePincode((place) => {
    setValue("city", place.district, { shouldValidate: true });
    setValue("state", place.state, { shouldValidate: true });
  });

  const open = (a: Address | "new") => {
    void pincode.lookUp("");
    setEditing(a);
    reset(a === "new" ? { label: "", fullName: "", phone: "", line1: "", line2: "", city: "", state: "", pincode: "" } : a);
  };
  const save = async (v: z.output<typeof savedAddressSchema>) => {
    void pincode.lookUp("");
    const done = await run(saveAddressAction(editing === "new" || !editing ? null : editing.id, v));
    if (!done) return;
    setList(done.data);
    setEditing(null);
    toast.success("Address saved");
  };
  const change = (p: () => ReturnType<typeof deleteAddressAction>, message: string) =>
    start(async () => {
      const done = await run(p());
      if (!done) return;
      setList(done.data);
      toast(message);
    });

  return (
    <div>
      <div className="grid gap-4 md:grid-cols-2">
        <AnimatePresence mode="popLayout">
          {list.map((a) => (
            <motion.div key={a.id} layout initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }} className={cn("relative border p-6", a.isDefault ? "border-ink" : "border-ink/10")}>
              <div className="flex items-center justify-between">
                <p className="eyebrow flex items-center gap-2">
                  <Home className="size-3.5" /> {a.label}
                </p>
                {a.isDefault && <span className="bg-olive px-2 py-0.5 text-[11px] tracking-[0.18em] text-ivory uppercase">Default</span>}
              </div>
              <address className="mt-4 text-sm leading-relaxed not-italic text-ink/80">
                {a.fullName}
                <br />
                {a.line1}
                {a.line2 && <>, {a.line2}</>}
                <br />
                {a.city}, {a.state} {a.pincode}
                <br />
                +91 {a.phone}
              </address>
              <div className="mt-3 -ml-2 flex flex-wrap text-xs">
                <button onClick={() => open(a)} className="eyebrow inline-flex min-h-11 items-center px-2 text-[11px] hover:text-olive">Edit</button>
                {!a.isDefault && (
                  <button disabled={busy} onClick={() => change(() => defaultAddressAction(a.id), "Default address updated")} className="eyebrow inline-flex min-h-11 items-center px-2 text-[11px] hover:text-olive">
                    Set as default
                  </button>
                )}
                <button disabled={busy} onClick={() => change(() => deleteAddressAction(a.id), "Address removed")} className="eyebrow inline-flex min-h-11 items-center gap-1 px-2 text-[11px] text-destructive">
                  <Trash2 className="size-3" /> Delete
                </button>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
        <motion.button layout onClick={() => open("new")} className="flex min-h-48 flex-col items-center justify-center gap-3 border border-dashed border-ink/25 text-sm text-ink/70 transition-colors hover:border-ink hover:text-ink">
          <span className="flex size-11 items-center justify-center rounded-full bg-sand"><Plus className="size-4" /></span>
          Add a new address
        </motion.button>
      </div>

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="max-h-[90dvh] max-w-[calc(100%-2rem)] overflow-y-auto rounded-none bg-ivory p-6 sm:max-w-lg sm:p-8">
          <DialogHeader>
            <DialogTitle className="font-display text-3xl font-medium">{editing === "new" ? "New address" : "Edit address"}</DialogTitle>
            <DialogDescription>Used for faster checkout.</DialogDescription>
          </DialogHeader>
          <form method="post" onSubmit={handleSubmit(save)} noValidate className="grid gap-4 sm:grid-cols-2">
            <Field label="Label" placeholder="Home, Office…" error={formState.errors.label?.message} {...register("label")} />
            <Field label="Full name" error={formState.errors.fullName?.message} {...register("fullName")} />
            <Field containerClassName="sm:col-span-2" label="Address" error={formState.errors.line1?.message} {...register("line1")} />
            <Field containerClassName="sm:col-span-2" label="Landmark (optional)" {...register("line2")} />
            <Field label="PIN code" inputMode="numeric" maxLength={6} hint={pincode.hint || "We fill in your district and state"} error={formState.errors.pincode?.message} {...register("pincode", { onChange: (ev) => void pincode.lookUp(ev.target.value) })} />
            <Field label="City / District" error={formState.errors.city?.message} {...register("city")} />
            <SelectField label="State" options={INDIAN_STATES} error={formState.errors.state?.message} {...register("state")} />
            <Field label="Mobile" inputMode="numeric" maxLength={10} error={formState.errors.phone?.message} {...register("phone")} />
            <LuxeButton type="submit" full className="sm:col-span-2" disabled={formState.isSubmitting}>{formState.isSubmitting ? "Saving…" : "Save address"}</LuxeButton>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/* ----------------------------- Settings --------------------------- */
const pwSchema = z
  .object({ current: z.string().min(1, "Enter your current password"), next: passwordField, confirm: z.string() })
  .refine((d) => d.next === d.confirm, { path: ["confirm"], message: "Passwords don't match" });

const PREFERENCES: { key: keyof NotificationPreferences; label: string; desc: string }[] = [
  { key: "orderUpdates", label: "Order updates", desc: "Emails when your order is confirmed, processed, dispatched and delivered" },
  { key: "newDrops", label: "New drops", desc: "Be first to know when a new batch lands" },
  { key: "restockAlerts", label: "Restock alerts", desc: "When a sold-out piece you asked about is back" },
];

export function AccountSettings({ user, preferences }: { user: CurrentUser; preferences: NotificationPreferences }) {
  const [prefs, setPrefs] = useState(preferences);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [typed, setTyped] = useState("");
  const [busy, start] = useTransition();
  const { register, handleSubmit, formState, reset } = useForm<z.infer<typeof pwSchema>>({ resolver: zodResolver(pwSchema), defaultValues: { current: "", next: "", confirm: "" } });

  const toggle = (key: keyof NotificationPreferences, label: string, on: boolean) =>
    start(async () => {
      const next = { ...prefs, [key]: on };
      setPrefs(next);
      if (await run(savePreferencesAction(next))) toast(`${label} ${on ? "on" : "off"}`);
      else setPrefs(prefs);
    });
  const changePw = async (v: z.infer<typeof pwSchema>) => {
    if (!(await run(changePasswordAction(v.current, v.next)))) return;
    reset();
    toast.success("Password updated", { description: "Other devices have been signed out." });
  };
  const remove = () =>
    start(async () => {
      if (await run(deleteAccountAction(typed))) leaveFor("/");
    });

  return (
    <div className="space-y-12">
      <section>
        <h2 className="font-display text-2xl">Notifications</h2>
        <div className="mt-2">
          {PREFERENCES.map((p) => (
            <div key={p.key} className="flex items-center justify-between gap-6 border-b border-ink/10 py-5">
              <div>
                <p className="text-sm">{p.label}</p>
                <p className="text-xs text-taupe">{p.desc}</p>
              </div>
              <ToggleSwitch checked={prefs[p.key]} label={p.label} onChange={(on) => !busy && toggle(p.key, p.label, on)} />
            </div>
          ))}
        </div>
      </section>
      <section>
        <h2 className="font-display text-2xl">Change password</h2>
        <form method="post" onSubmit={handleSubmit(changePw)} noValidate className="mt-6 grid max-w-xl gap-4">
          <Field label="Current password" type="password" autoComplete="current-password" error={formState.errors.current?.message} {...register("current")} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="New password" type="password" autoComplete="new-password" error={formState.errors.next?.message} {...register("next")} />
            <Field label="Confirm" type="password" autoComplete="new-password" error={formState.errors.confirm?.message} {...register("confirm")} />
          </div>
          <p className="text-xs text-taupe">
            Signed up with Google? <Link href="/forgot-password" className="text-ink underline underline-offset-4">Set a password by email</Link> instead.
          </p>
          <LuxeButton type="submit" className="justify-self-start" disabled={formState.isSubmitting}>
            {formState.isSubmitting ? "Updating…" : "Update password"}
          </LuxeButton>
        </form>
      </section>
      {!isStaff(user.role) && (
        <section className="border-t border-ink/10 pt-10">
          <h2 className="font-display text-2xl text-destructive">Delete account</h2>
          <p className="mt-2 max-w-lg text-sm text-taupe">Permanently remove your profile, addresses and wishlist. Order records are kept as our sales records.</p>
          <LuxeButton variant="outline" className="mt-5 border-destructive/50 text-destructive" onClick={() => setConfirmDelete(true)}>
            Delete my account
          </LuxeButton>
        </section>
      )}
      <Dialog open={confirmDelete} onOpenChange={(o) => { setConfirmDelete(o); setTyped(""); }}>
        <DialogContent className="max-w-[calc(100%-2rem)] rounded-none bg-ivory p-8 sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display text-3xl font-medium">Are you sure?</DialogTitle>
            <DialogDescription>This can&apos;t be undone. Type {user.email} to confirm.</DialogDescription>
          </DialogHeader>
          <Field label="Your email address" type="email" autoComplete="off" value={typed} onChange={(e) => setTyped(e.target.value)} />
          <div className="grid grid-cols-2 gap-3">
            <LuxeButton variant="outline" onClick={() => setConfirmDelete(false)}>Cancel</LuxeButton>
            <LuxeButton onClick={remove} disabled={busy || typed.trim().toLowerCase() !== user.email.toLowerCase()}>{busy ? "Deleting…" : "Delete"}</LuxeButton>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

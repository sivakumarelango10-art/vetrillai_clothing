"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { AnimatePresence, motion } from "motion/react";
import { Edit3, Home, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { formatPrice } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useWishlist } from "@/stores/wishlist";
import { useAuth } from "@/stores/ui";
import type { Address, Order } from "@/types";
import { Field, INDIAN_STATES, SelectField } from "../forms/field";
import { Counter } from "../motion/effects";
import { LuxeButton, LuxeLink } from "../shared/luxe-button";
import { OrderCard } from "./order-ui";

/* ---------------------------- Overview ---------------------------- */
const profileSchema = z.object({
  firstName: z.string().min(2, "Required"),
  lastName: z.string().min(1, "Required"),
  email: z.email("Enter a valid email"),
  phone: z.string().regex(/^$|^[6-9]\d{9}$/, "Enter a valid mobile number"),
  birthday: z.string().optional(),
});

export function AccountOverview({ orders }: { orders: Order[] }) {
  const user = useAuth((s) => s.user)!;
  const update = useAuth((s) => s.updateProfile);
  const wishCount = useWishlist((s) => s.ids.length);
  const [edit, setEdit] = useState(false);
  const { register, handleSubmit, formState, reset } = useForm<z.infer<typeof profileSchema>>({ resolver: zodResolver(profileSchema), values: { firstName: user.firstName, lastName: user.lastName, email: user.email, phone: user.phone, birthday: user.birthday ?? "" } });
  const spent = orders.filter((o) => o.status !== "cancelled").reduce((s, o) => s + o.total, 0);

  const save = async (v: z.infer<typeof profileSchema>) => {
    await new Promise((r) => setTimeout(r, 500));
    update(v);
    setEdit(false);
    toast.success("Profile updated");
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
            <p className="eyebrow text-[9.5px] text-taupe">{s.label}</p>
            <p className="mt-2 font-display text-3xl sm:text-4xl">{s.money ? <Counter value={s.value} format={(n) => formatPrice(Math.round(n))} /> : <Counter value={s.value} />}</p>
          </div>
        ))}
      </div>

      <section className="grid gap-6 md:grid-cols-2">
        <div className="border border-ink/10 p-6">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-2xl">Profile</h2>
            <button onClick={() => setEdit(true)} className="eyebrow inline-flex items-center gap-1.5 text-[10px] text-ink/70 hover:text-ink">
              <Edit3 className="size-3.5" /> Edit
            </button>
          </div>
          <dl className="mt-5 space-y-3 text-sm">
            {[
              ["Name", `${user.firstName} ${user.lastName}`.trim()],
              ["Email", user.email],
              ["Mobile", user.phone || "—"],
              ["Birthday", user.birthday || "Add for a birthday surprise"],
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
          <Link href="/account/orders" className="eyebrow link-underline text-ink/70">View all</Link>
        </div>
        <div className="space-y-4">
          {orders.slice(0, 2).map((o) => (
            <OrderCard key={o.id} order={o} />
          ))}
        </div>
      </section>

      <Dialog open={edit} onOpenChange={(o) => { setEdit(o); if (!o) reset(); }}>
        <DialogContent className="max-w-[calc(100%-2rem)] rounded-none bg-ivory p-6 sm:max-w-lg sm:p-8">
          <DialogHeader>
            <DialogTitle className="font-display text-3xl font-normal">Edit profile</DialogTitle>
            <DialogDescription>Changes save to this device until Supabase profiles are connected.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit(save)} noValidate className="grid gap-4 sm:grid-cols-2">
            <Field label="First name" error={formState.errors.firstName?.message} {...register("firstName")} />
            <Field label="Last name" error={formState.errors.lastName?.message} {...register("lastName")} />
            <Field containerClassName="sm:col-span-2" label="Email" type="email" error={formState.errors.email?.message} {...register("email")} />
            <Field label="Mobile" inputMode="numeric" maxLength={10} error={formState.errors.phone?.message} {...register("phone")} />
            <Field label="Birthday" type="date" {...register("birthday")} />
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
export function OrdersList({ orders }: { orders: Order[] }) {
  const [tab, setTab] = useState<"all" | "active" | "delivered">("all");
  const filtered = orders.filter((o) => (tab === "all" ? true : tab === "delivered" ? o.status === "delivered" : !["delivered", "cancelled"].includes(o.status)));
  return (
    <div>
      <div className="mb-6 flex gap-2">
        {(["all", "active", "delivered"] as const).map((t) => (
          <button key={t} onClick={() => setTab(t)} className={cn("relative px-4 py-2 text-sm capitalize transition-colors", tab === t ? "text-ivory" : "text-ink/70 hover:text-ink")}>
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
const addrSchema = z.object({
  label: z.string().min(2, "Give it a name"),
  fullName: z.string().min(2, "Required"),
  phone: z.string().regex(/^[6-9]\d{9}$/, "Enter a valid mobile number"),
  line1: z.string().min(5, "Required"),
  line2: z.string().optional(),
  city: z.string().min(2, "Required"),
  state: z.string().min(2, "Select a state"),
  pincode: z.string().regex(/^[1-9][0-9]{5}$/, "6-digit PIN code"),
});

export function AddressBook({ initial }: { initial: Address[] }) {
  const [list, setList] = useState(initial);
  const [editing, setEditing] = useState<Address | "new" | null>(null);
  const { register, handleSubmit, formState, reset } = useForm<z.infer<typeof addrSchema>>({ resolver: zodResolver(addrSchema) });

  const open = (a: Address | "new") => {
    setEditing(a);
    reset(a === "new" ? { label: "", fullName: "", phone: "", line1: "", line2: "", city: "", state: "", pincode: "" } : a);
  };
  const save = (v: z.infer<typeof addrSchema>) => {
    if (editing === "new") setList((l) => [...l, { ...v, id: `addr-${Date.now()}`, isDefault: l.length === 0 }]);
    else if (editing) setList((l) => l.map((a) => (a.id === editing.id ? { ...a, ...v } : a)));
    setEditing(null);
    toast.success("Address saved");
  };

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
                {a.isDefault && <span className="bg-olive px-2 py-0.5 text-[9px] tracking-[0.18em] text-ivory uppercase">Default</span>}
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
              <div className="mt-5 flex flex-wrap gap-4 text-xs">
                <button onClick={() => open(a)} className="eyebrow link-underline text-[10px]">Edit</button>
                {!a.isDefault && (
                  <button onClick={() => { setList((l) => l.map((x) => ({ ...x, isDefault: x.id === a.id }))); toast("Default address updated"); }} className="eyebrow link-underline text-[10px]">
                    Set as default
                  </button>
                )}
                <button onClick={() => { setList((l) => l.filter((x) => x.id !== a.id)); toast("Address removed"); }} className="eyebrow inline-flex items-center gap-1 text-[10px] text-destructive">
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
            <DialogTitle className="font-display text-3xl font-normal">{editing === "new" ? "New address" : "Edit address"}</DialogTitle>
            <DialogDescription>Used for faster checkout.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit(save)} noValidate className="grid gap-4 sm:grid-cols-2">
            <Field label="Label" placeholder="Home, Office…" error={formState.errors.label?.message} {...register("label")} />
            <Field label="Full name" error={formState.errors.fullName?.message} {...register("fullName")} />
            <Field containerClassName="sm:col-span-2" label="Address" error={formState.errors.line1?.message} {...register("line1")} />
            <Field containerClassName="sm:col-span-2" label="Landmark (optional)" {...register("line2")} />
            <Field label="City" error={formState.errors.city?.message} {...register("city")} />
            <SelectField label="State" options={INDIAN_STATES} error={formState.errors.state?.message} {...register("state")} />
            <Field label="PIN code" inputMode="numeric" maxLength={6} error={formState.errors.pincode?.message} {...register("pincode")} />
            <Field label="Mobile" inputMode="numeric" maxLength={10} error={formState.errors.phone?.message} {...register("phone")} />
            <LuxeButton type="submit" full className="sm:col-span-2">Save address</LuxeButton>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/* ----------------------------- Settings --------------------------- */
const pwSchema = z
  .object({ current: z.string().min(6, "Enter your current password"), next: z.string().min(8, "At least 8 characters"), confirm: z.string() })
  .refine((d) => d.next === d.confirm, { path: ["confirm"], message: "Passwords don't match" });

function Toggle({ label, desc, defaultOn }: { label: string; desc: string; defaultOn?: boolean }) {
  const [on, setOn] = useState(!!defaultOn);
  return (
    <div className="flex items-center justify-between gap-6 border-b border-ink/10 py-5">
      <div>
        <p className="text-sm">{label}</p>
        <p className="text-xs text-taupe">{desc}</p>
      </div>
      <button role="switch" aria-checked={on} aria-label={label} onClick={() => { setOn(!on); toast(`${label} ${!on ? "on" : "off"}`); }} className={cn("relative h-6 w-11 shrink-0 rounded-full transition-colors duration-300", on ? "bg-olive" : "bg-ink/15")}>
        <motion.span layout transition={{ type: "spring", stiffness: 500, damping: 30 }} className={cn("absolute top-1 size-4 rounded-full bg-ivory shadow", on ? "right-1" : "left-1")} />
      </button>
    </div>
  );
}

export function AccountSettings() {
  const router = useRouter();
  const signOut = useAuth((s) => s.signOut);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const { register, handleSubmit, formState, reset } = useForm<z.infer<typeof pwSchema>>({ resolver: zodResolver(pwSchema) });
  const changePw = async () => {
    await new Promise((r) => setTimeout(r, 700));
    reset();
    toast.success("Password updated", { description: "Demo only — Supabase Auth will handle this." });
  };
  return (
    <div className="space-y-12">
      <section>
        <h2 className="font-display text-2xl">Notifications</h2>
        <div className="mt-2">
          <Toggle label="Order updates" desc="SMS & WhatsApp updates for dispatch and delivery" defaultOn />
          <Toggle label="New drops" desc="Be first to know when a new batch lands" defaultOn />
          <Toggle label="Restock alerts" desc="When sold-out pieces in your wishlist return" />
        </div>
      </section>
      <section>
        <h2 className="font-display text-2xl">Change password</h2>
        <form onSubmit={handleSubmit(changePw)} noValidate className="mt-6 grid max-w-xl gap-4">
          <Field label="Current password" type="password" error={formState.errors.current?.message} {...register("current")} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="New password" type="password" error={formState.errors.next?.message} {...register("next")} />
            <Field label="Confirm" type="password" error={formState.errors.confirm?.message} {...register("confirm")} />
          </div>
          <LuxeButton type="submit" className="justify-self-start" disabled={formState.isSubmitting}>
            {formState.isSubmitting ? "Updating…" : "Update password"}
          </LuxeButton>
        </form>
      </section>
      <section className="border-t border-ink/10 pt-10">
        <h2 className="font-display text-2xl text-destructive">Delete account</h2>
        <p className="mt-2 max-w-lg text-sm text-taupe">Permanently remove your profile, addresses and wishlist. Order records are retained as required by law.</p>
        <LuxeButton variant="outline" className="mt-5 border-destructive/50 text-destructive" onClick={() => setConfirmDelete(true)}>
          Delete my account
        </LuxeButton>
      </section>
      <Dialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <DialogContent className="max-w-[calc(100%-2rem)] rounded-none bg-ivory p-8 sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display text-3xl font-normal">Are you sure?</DialogTitle>
            <DialogDescription>This can&apos;t be undone. In this demo it simply signs you out.</DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-3">
            <LuxeButton variant="outline" onClick={() => setConfirmDelete(false)}>Cancel</LuxeButton>
            <LuxeButton onClick={() => { signOut(); toast("Account deletion requested"); router.push("/"); }}>Delete</LuxeButton>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

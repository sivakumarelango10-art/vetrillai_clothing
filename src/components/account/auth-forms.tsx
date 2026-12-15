"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { AnimatePresence, motion } from "motion/react";
import { AlertCircle, Loader2, MailCheck } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { cn } from "@/lib/utils";
import { requestPasswordReset, signIn, signUp } from "@/services/auth";
import { useAuth } from "@/stores/ui";
import { Field } from "../forms/field";
import { EASE } from "../motion/reveal";
import { LuxeButton } from "../shared/luxe-button";

function FormError({ message }: { message: string | null }) {
  return (
    <AnimatePresence>
      {message && (
        <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} role="alert" className="overflow-hidden">
          <p className="flex items-center gap-2 border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
            <AlertCircle className="size-4 shrink-0" /> {message}
          </p>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function Heading({ eyebrow, title, sub }: { eyebrow: string; title: string; sub: React.ReactNode }) {
  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, ease: EASE }} className="mb-10">
      <p className="eyebrow text-olive">{eyebrow}</p>
      <h1 className="display-md mt-3">{title}</h1>
      <p className="mt-3 text-sm text-taupe">{sub}</p>
    </motion.div>
  );
}

function Submit({ loading, children }: { loading: boolean; children: React.ReactNode }) {
  return (
    <LuxeButton type="submit" full size="lg" disabled={loading}>
      {loading ? <Loader2 className="animate-spin" /> : children}
    </LuxeButton>
  );
}

/* ------------------------------ Login ------------------------------ */
const loginSchema = z.object({ email: z.email("Enter a valid email"), password: z.string().min(6, "Password must be at least 6 characters"), remember: z.boolean().optional() });

export function LoginForm() {
  const router = useRouter();
  const setUser = useAuth((s) => s.setUser);
  const [error, setError] = useState<string | null>(null);
  const { register, handleSubmit, formState } = useForm<z.infer<typeof loginSchema>>({ resolver: zodResolver(loginSchema), defaultValues: { remember: true } });

  const onSubmit = async (v: z.infer<typeof loginSchema>) => {
    setError(null);
    const res = await signIn(v.email, v.password);
    if (!res.ok) return setError(res.error);
    setUser(res.user);
    toast.success(`Welcome back, ${res.user.firstName}`);
    const next = new URLSearchParams(window.location.search).get("next");
    router.push(next && next.startsWith("/") ? next : "/account");
  };

  return (
    <>
      <Heading eyebrow="Sign in" title="Welcome back" sub={<>New here? <Link href="/register" className="link-underline text-ink">Create an account</Link></>} />
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
        <FormError message={error} />
        <Field label="Email" type="email" autoComplete="email" error={formState.errors.email?.message} {...register("email")} />
        <Field label="Password" type="password" autoComplete="current-password" error={formState.errors.password?.message} {...register("password")} />
        <div className="flex items-center justify-between text-sm">
          <label className="flex items-center gap-2.5 text-ink/80">
            <input type="checkbox" className="size-4 accent-[var(--color-olive)]" {...register("remember")} /> Remember me
          </label>
          <Link href="/forgot-password" className="link-underline text-ink/80">
            Forgot password?
          </Link>
        </div>
        <Submit loading={formState.isSubmitting}>Sign in</Submit>
        <p className="text-center text-xs text-taupe">Demo mode: any email and a 6+ character password will sign you in. Supabase Auth connects in the next phase.</p>
      </form>
    </>
  );
}

/* ----------------------------- Register ---------------------------- */
const registerSchema = z
  .object({
    firstName: z.string().min(2, "First name is required"),
    lastName: z.string().min(1, "Last name is required"),
    email: z.email("Enter a valid email"),
    phone: z.string().regex(/^$|^[6-9]\d{9}$/, "Enter a valid 10-digit mobile number").optional(),
    password: z.string().min(8, "Use at least 8 characters").regex(/[A-Z]/, "Add an uppercase letter").regex(/[0-9]/, "Add a number"),
    confirm: z.string(),
    terms: z.literal(true, { error: "Please accept the terms to continue" }),
  })
  .refine((d) => d.password === d.confirm, { path: ["confirm"], message: "Passwords don't match" });

function strength(pw: string) {
  let s = 0;
  if (pw.length >= 8) s++;
  if (/[A-Z]/.test(pw)) s++;
  if (/[0-9]/.test(pw)) s++;
  if (/[^A-Za-z0-9]/.test(pw)) s++;
  return s;
}

export function RegisterForm() {
  const router = useRouter();
  const setUser = useAuth((s) => s.setUser);
  const { register, handleSubmit, formState, watch } = useForm<z.infer<typeof registerSchema>>({ resolver: zodResolver(registerSchema) });
  const pw = watch("password") ?? "";
  const s = strength(pw);
  const e = formState.errors;

  const onSubmit = async (v: z.infer<typeof registerSchema>) => {
    const res = await signUp({ firstName: v.firstName, lastName: v.lastName, email: v.email, phone: v.phone });
    if (!res.ok) return;
    setUser(res.user);
    toast.success("Your account is ready", { description: "Welcome to the Vetrillai circle." });
    router.push("/account");
  };

  return (
    <>
      <Heading eyebrow="Join us" title="Create your account" sub={<>Already a member? <Link href="/login" className="link-underline text-ink">Sign in</Link></>} />
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="First name" autoComplete="given-name" error={e.firstName?.message} {...register("firstName")} />
          <Field label="Last name" autoComplete="family-name" error={e.lastName?.message} {...register("lastName")} />
        </div>
        <Field label="Email" type="email" autoComplete="email" error={e.email?.message} {...register("email")} />
        <Field label="Mobile (optional)" type="tel" inputMode="numeric" maxLength={10} error={e.phone?.message} {...register("phone")} />
        <div>
          <Field label="Password" type="password" autoComplete="new-password" error={e.password?.message} {...register("password")} />
          <div className="mt-2 flex gap-1.5" aria-hidden>
            {[0, 1, 2, 3].map((k) => (
              <span key={k} className="h-[3px] flex-1 bg-ink/10">
                <motion.span className={cn("block h-full", s <= 1 ? "bg-destructive" : s === 2 ? "bg-clay" : "bg-olive")} initial={false} animate={{ width: k < s ? "100%" : "0%" }} transition={{ duration: 0.4 }} />
              </span>
            ))}
          </div>
          <p className="mt-1.5 text-xs text-taupe">{pw ? ["Too weak", "Weak", "Fair", "Good", "Strong"][s] : "8+ characters, one uppercase letter and a number"}</p>
        </div>
        <Field label="Confirm password" type="password" autoComplete="new-password" error={e.confirm?.message} {...register("confirm")} />
        <div>
          <label className="flex items-start gap-2.5 text-sm text-ink/80">
            <input type="checkbox" className="mt-0.5 size-4 accent-[var(--color-olive)]" {...register("terms")} />
            <span>
              I agree to the <Link href="/terms" className="link-underline text-ink">Terms</Link> and <Link href="/privacy-policy" className="link-underline text-ink">Privacy Policy</Link>.
            </span>
          </label>
          {e.terms && <p className="mt-1.5 text-xs text-destructive" role="alert">{e.terms.message}</p>}
        </div>
        <Submit loading={formState.isSubmitting}>Create account</Submit>
      </form>
    </>
  );
}

/* -------------------------- Forgot password ------------------------- */
const forgotSchema = z.object({ email: z.email("Enter a valid email") });

export function ForgotPasswordForm() {
  const [sent, setSent] = useState<string | null>(null);
  const { register, handleSubmit, formState } = useForm<z.infer<typeof forgotSchema>>({ resolver: zodResolver(forgotSchema) });

  const onSubmit = async (v: z.infer<typeof forgotSchema>) => {
    await requestPasswordReset(v.email);
    setSent(v.email);
  };

  return (
    <AnimatePresence mode="wait">
      {sent ? (
        <motion.div key="sent" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="text-center">
          <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 260, damping: 16, delay: 0.1 }} className="mx-auto flex size-20 items-center justify-center rounded-full bg-olive/10">
            <MailCheck className="size-8 stroke-[1.2] text-olive" />
          </motion.div>
          <h1 className="display-md mt-8">Check your inbox</h1>
          <p className="mt-3 text-sm text-taupe">If an account exists for <span className="text-ink">{sent}</span>, a reset link is on its way. It expires in 30 minutes.</p>
          <div className="mt-10 grid gap-3">
            <LuxeButton variant="outline" onClick={() => setSent(null)}>Use a different email</LuxeButton>
            <Link href="/login" className="eyebrow link-underline mx-auto mt-2 text-ink">Back to sign in</Link>
          </div>
        </motion.div>
      ) : (
        <motion.div key="form" exit={{ opacity: 0, y: -20 }}>
          <Heading eyebrow="Account recovery" title="Reset your password" sub="Enter the email you used to sign up and we'll send you a secure link." />
          <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
            <Field label="Email" type="email" autoComplete="email" error={formState.errors.email?.message} {...register("email")} />
            <Submit loading={formState.isSubmitting}>Send reset link</Submit>
            <p className="text-center text-sm">
              <Link href="/login" className="link-underline text-ink/80">Remembered it? Sign in</Link>
            </p>
          </form>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

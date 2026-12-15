"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { AnimatePresence, motion } from "motion/react";
import { AlertCircle, Info, Loader2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { cn } from "@/lib/utils";
import { DEMO_PROFILE, requestPasswordReset, signIn, signUp, updatePassword, type AuthError } from "@/services/auth";
import { useAuth } from "@/stores/ui";
import { Field } from "../forms/field";
import { EASE } from "../motion/reveal";
import { LuxeButton } from "../shared/luxe-button";

/* ------------------------------------------------------------------ */

function Notice({ error, onPreview }: { error: AuthError | null; onPreview?: () => void }) {
  return (
    <AnimatePresence initial={false}>
      {error && (
        <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.25 }} role="alert" className="overflow-hidden">
          {error.code === "not_configured" ? (
            <div className="border border-olive/25 bg-olive/[0.06] p-4 text-[14px] leading-relaxed text-ink/85">
              <p className="flex gap-2.5">
                <Info className="mt-0.5 size-4 shrink-0 text-olive" />
                <span>{error.error}</span>
              </p>
              {onPreview && (
                <button type="button" onClick={onPreview} className="mt-3 ml-6.5 text-[13px] font-semibold text-olive underline underline-offset-4 hover:text-ink">
                  Preview the account area (demo data)
                </button>
              )}
            </div>
          ) : (
            <p className="flex items-start gap-2.5 border border-destructive/30 bg-destructive/5 p-4 text-[14px] text-destructive">
              <AlertCircle className="mt-0.5 size-4 shrink-0" /> {error.error}
            </p>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function Heading({ title, sub }: { title: string; sub: React.ReactNode }) {
  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: EASE }} className="mb-7 text-center">
      <h1 className="font-display text-[2.25rem] leading-[1.05] font-medium sm:text-[2.6rem]">{title}</h1>
      <p className="mt-2 text-[15px] text-taupe">{sub}</p>
    </motion.div>
  );
}

function Submit({ loading, label, loadingLabel }: { loading: boolean; label: string; loadingLabel: string }) {
  return (
    <LuxeButton type="submit" full size="lg" disabled={loading} aria-busy={loading}>
      {loading ? (
        <span className="inline-flex items-center gap-2.5">
          <Loader2 className="animate-spin" /> {loadingLabel}
        </span>
      ) : (
        label
      )}
    </LuxeButton>
  );
}

function usePreview() {
  const router = useRouter();
  const setUser = useAuth((s) => s.setUser);
  return () => {
    setUser(DEMO_PROFILE);
    toast("Previewing the account area", { description: "Sample data only — no real account was created." });
    router.push("/account");
  };
}

const emailProps = { type: "email", inputMode: "email", autoComplete: "email", autoCapitalize: "none", autoCorrect: "off", spellCheck: false } as const;

/* ------------------------------ Login ------------------------------ */
const loginSchema = z.object({
  email: z.email("Enter a valid email address"),
  password: z.string().min(1, "Enter your password"),
  remember: z.boolean().optional(),
});

export function LoginForm() {
  const preview = usePreview();
  const [error, setError] = useState<AuthError | null>(null);
  const { register, handleSubmit, formState } = useForm<z.infer<typeof loginSchema>>({ resolver: zodResolver(loginSchema), defaultValues: { remember: true } });

  const onSubmit = async (v: z.infer<typeof loginSchema>) => {
    setError(null);
    const res = await signIn(v.email, v.password);
    if (!res.ok) return setError(res);
    // Real session handling lands with Supabase Auth.
  };

  return (
    <>
      <Heading title="Welcome back" sub="Sign in to track orders and see your wishlist." />
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
        <Notice error={error} onPreview={preview} />
        <Field label="Email address" placeholder="you@example.com" enterKeyHint="next" error={formState.errors.email?.message} {...emailProps} {...register("email")} />
        <div>
          <Field label="Password" type="password" autoComplete="current-password" enterKeyHint="go" error={formState.errors.password?.message} {...register("password")} />
          <div className="mt-3 flex items-center justify-between">
            <label className="flex min-h-11 cursor-pointer items-center gap-2.5 text-[14px] text-ink/80">
              <input type="checkbox" className="size-[18px] accent-[var(--color-olive)]" {...register("remember")} /> Remember me
            </label>
            <Link href="/forgot-password" className="min-h-11 content-center text-[14px] font-medium text-ink underline-offset-4 hover:underline">
              Forgot password?
            </Link>
          </div>
        </div>
        <Submit loading={formState.isSubmitting} label="Sign in" loadingLabel="Signing in…" />
      </form>
      <p className="mt-8 text-center text-[14px] text-taupe">
        New to Vetrillai?{" "}
        <Link href="/register" className="font-semibold text-ink underline-offset-4 hover:underline">
          Create an account
        </Link>
      </p>
    </>
  );
}

/* ----------------------------- Register ---------------------------- */
const registerSchema = z
  .object({
    firstName: z.string().trim().min(2, "Enter your first name"),
    lastName: z.string().trim().min(1, "Enter your last name"),
    email: z.email("Enter a valid email address"),
    phone: z.string().regex(/^$|^[6-9]\d{9}$/, "Enter a valid 10-digit mobile number").optional(),
    password: z.string().min(8, "Use at least 8 characters").regex(/[A-Z]/, "Add an uppercase letter").regex(/[0-9]/, "Add a number"),
    confirm: z.string().min(1, "Confirm your password"),
    terms: z.literal(true, { error: "Please accept the terms to continue" }),
  })
  .refine((d) => d.password === d.confirm, { path: ["confirm"], message: "Passwords don't match" });
type RegisterValues = z.infer<typeof registerSchema>;

function strength(pw: string) {
  let s = 0;
  if (pw.length >= 8) s++;
  if (/[A-Z]/.test(pw)) s++;
  if (/[0-9]/.test(pw)) s++;
  if (/[^A-Za-z0-9]/.test(pw)) s++;
  return s;
}

export function RegisterForm() {
  const preview = usePreview();
  const [error, setError] = useState<AuthError | null>(null);
  const { register, handleSubmit, formState, control } = useForm<RegisterValues>({ resolver: zodResolver(registerSchema) });
  const pw = useWatch({ control, name: "password" }) ?? "";
  const s = strength(pw);
  const e = formState.errors;

  const onSubmit = async (v: RegisterValues) => {
    setError(null);
    const res = await signUp({ firstName: v.firstName, lastName: v.lastName, email: v.email, phone: v.phone, password: v.password });
    if (!res.ok) return setError(res);
  };

  return (
    <>
      <Heading title="Create your account" sub="Join the circle for early access to new batches." />
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
        <Notice error={error} onPreview={preview} />
        <div className="grid gap-5 min-[420px]:grid-cols-2">
          <Field label="First name" autoComplete="given-name" autoCapitalize="words" enterKeyHint="next" error={e.firstName?.message} {...register("firstName")} />
          <Field label="Last name" autoComplete="family-name" autoCapitalize="words" enterKeyHint="next" error={e.lastName?.message} {...register("lastName")} />
        </div>
        <Field label="Email address" placeholder="you@example.com" enterKeyHint="next" error={e.email?.message} {...emailProps} {...register("email")} />
        <Field label="Mobile number (optional)" type="tel" inputMode="numeric" autoComplete="tel-national" maxLength={10} placeholder="98765 43210" enterKeyHint="next" error={e.phone?.message} hint="For order updates on WhatsApp" {...register("phone")} />
        <div>
          <Field label="Password" type="password" autoComplete="new-password" enterKeyHint="next" error={e.password?.message} {...register("password")} />
          <div className="mt-2.5 flex gap-1.5" aria-hidden>
            {[0, 1, 2, 3].map((k) => (
              <span key={k} className="h-[3px] flex-1 overflow-hidden bg-ink/10">
                <motion.span className={cn("block h-full", s <= 1 ? "bg-destructive" : s === 2 ? "bg-clay" : "bg-olive")} initial={false} animate={{ width: k < s ? "100%" : "0%" }} transition={{ duration: 0.3 }} />
              </span>
            ))}
          </div>
          <p className="mt-1.5 text-[12px] text-taupe" aria-live="polite">{pw ? `Strength: ${["too weak", "weak", "fair", "good", "strong"][s]}` : "8+ characters with an uppercase letter and a number"}</p>
        </div>
        <Field label="Confirm password" type="password" autoComplete="new-password" enterKeyHint="done" error={e.confirm?.message} {...register("confirm")} />
        <div>
          <label className="flex cursor-pointer items-start gap-3 text-[14px] leading-relaxed text-ink/80">
            <input type="checkbox" className="mt-1 size-[18px] shrink-0 accent-[var(--color-olive)]" aria-invalid={!!e.terms} {...register("terms")} />
            <span>
              I agree to the <Link href="/terms" className="font-medium text-ink underline underline-offset-4">Terms</Link> and <Link href="/privacy-policy" className="font-medium text-ink underline underline-offset-4">Privacy Policy</Link>.
            </span>
          </label>
          {e.terms && <p className="mt-1.5 text-[13px] text-destructive" role="alert">{e.terms.message}</p>}
        </div>
        <Submit loading={formState.isSubmitting} label="Create account" loadingLabel="Creating account…" />
      </form>
      <p className="mt-8 text-center text-[14px] text-taupe">
        Already a member?{" "}
        <Link href="/login" className="font-semibold text-ink underline-offset-4 hover:underline">
          Sign in
        </Link>
      </p>
    </>
  );
}

/* -------------------------- Forgot password ------------------------- */
const forgotSchema = z.object({ email: z.email("Enter a valid email address") });

export function ForgotPasswordForm() {
  const [error, setError] = useState<AuthError | null>(null);
  const { register, handleSubmit, formState } = useForm<z.infer<typeof forgotSchema>>({ resolver: zodResolver(forgotSchema) });

  const onSubmit = async (v: z.infer<typeof forgotSchema>) => {
    setError(null);
    const res = await requestPasswordReset(v.email);
    if (!res.ok) setError(res);
  };

  return (
    <>
      <Heading title="Reset your password" sub="Enter your account email and we'll send a secure reset link." />
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
        <Notice error={error} />
        <Field label="Email address" placeholder="you@example.com" enterKeyHint="send" error={formState.errors.email?.message} {...emailProps} {...register("email")} />
        <Submit loading={formState.isSubmitting} label="Send reset link" loadingLabel="Sending…" />
      </form>
      <p className="mt-8 text-center text-[14px] text-taupe">
        Remembered it?{" "}
        <Link href="/login" className="font-semibold text-ink underline-offset-4 hover:underline">
          Back to sign in
        </Link>
      </p>
    </>
  );
}

/* --------------------------- Reset password -------------------------- */
const resetSchema = z
  .object({
    password: z.string().min(8, "Use at least 8 characters").regex(/[A-Z]/, "Add an uppercase letter").regex(/[0-9]/, "Add a number"),
    confirm: z.string().min(1, "Confirm your password"),
  })
  .refine((d) => d.password === d.confirm, { path: ["confirm"], message: "Passwords don't match" });

export function ResetPasswordForm() {
  const [error, setError] = useState<AuthError | null>(null);
  const { register, handleSubmit, formState } = useForm<z.infer<typeof resetSchema>>({ resolver: zodResolver(resetSchema) });
  const onSubmit = async (v: z.infer<typeof resetSchema>) => {
    setError(null);
    const res = await updatePassword(v.password);
    if (!res.ok) setError(res);
  };
  return (
    <>
      <Heading title="Choose a new password" sub="Opened from the link in your reset email." />
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
        <Notice error={error} />
        <Field label="New password" type="password" autoComplete="new-password" enterKeyHint="next" error={formState.errors.password?.message} hint="8+ characters with an uppercase letter and a number" {...register("password")} />
        <Field label="Confirm new password" type="password" autoComplete="new-password" enterKeyHint="done" error={formState.errors.confirm?.message} {...register("confirm")} />
        <Submit loading={formState.isSubmitting} label="Update password" loadingLabel="Updating…" />
      </form>
      <p className="mt-8 text-center text-[14px] text-taupe">
        <Link href="/login" className="font-semibold text-ink underline-offset-4 hover:underline">
          Back to sign in
        </Link>
      </p>
    </>
  );
}

"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { AnimatePresence, motion } from "motion/react";
import { AlertCircle, Loader2, MailCheck } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { emailField, loginSchema, passwordField, registerSchema as accountSchema } from "@/lib/schemas";
import { cn } from "@/lib/utils";
import { call } from "@/lib/call";
import type { ActionResult } from "@/types";
import { requestPasswordResetAction, resendConfirmationAction, resetPasswordAction, signInAction, signUpAction, startGoogleAction } from "@/server/actions/auth";
import { Field } from "../forms/field";
import { EASE } from "../motion/reveal";
import { GoogleIcon } from "../shared/icons";
import { LuxeButton } from "../shared/luxe-button";

/* ------------------------------------------------------------------ */


function Notice({ error }: { error: string }) {
  return (
    <AnimatePresence initial={false}>
      {error && (
        <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.25 }} role="alert" className="overflow-hidden">
          <p className="flex items-start gap-2.5 border border-destructive/30 bg-destructive/5 p-4 text-[14px] text-destructive">
            <AlertCircle className="mt-0.5 size-4 shrink-0" /> {error}
          </p>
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

function GoogleButton({ next, onError }: { next: string; onError: (m: string) => void }) {
  const [busy, setBusy] = useState(false);
  const start = async () => {
    setBusy(true);
    onError("");
    const r = await call(startGoogleAction(next));
    if (r.ok) return window.location.assign(r.data.url);
    setBusy(false);
    onError(r.error);
  };
  return (
    <>
      <button type="button" onClick={start} disabled={busy} aria-busy={busy} className="flex h-[52px] w-full items-center justify-center gap-3 rounded-[2px] border border-ink/20 bg-paper text-[15px] font-medium text-ink transition-colors hover:border-ink disabled:opacity-60">
        {busy ? <Loader2 className="size-[18px] animate-spin" /> : <GoogleIcon className="size-[18px]" />} Continue with Google
      </button>
      <p className="flex items-center gap-4 text-[13px] text-taupe before:h-px before:flex-1 before:bg-ink/10 after:h-px after:flex-1 after:bg-ink/10">or use your email</p>
    </>
  );
}

function CheckEmail({ email, title, children, resend }: { email: string; title: string; children: React.ReactNode; resend: () => Promise<ActionResult<unknown>> }) {
  const [state, setState] = useState<"idle" | "busy" | "sent">("idle");
  const [error, setError] = useState("");
  const again = async () => {
    setState("busy");
    setError("");
    const r = await call(resend());
    setState(r.ok ? "sent" : "idle");
    if (!r.ok) setError(r.error);
  };
  return (
    <div className="text-center" role="status">
      <MailCheck className="mx-auto size-10 stroke-[1.2] text-olive" />
      <h1 className="mt-5 font-display text-[2.25rem] leading-[1.05] font-medium">{title}</h1>
      <p className="mt-3 text-[15px] text-taupe">
        {children} <span className="font-medium break-words text-ink">{email}</span>. It can take a minute, and may land in your spam folder.
      </p>
      <div className="mt-6 space-y-4 text-left">
        <Notice error={error} />
        <LuxeButton variant="outline" full onClick={again} disabled={state !== "idle"}>
          {state === "sent" ? "Sent again" : state === "busy" ? "Sending…" : "Send it again"}
        </LuxeButton>
      </div>
      <p className="mt-8 text-[14px] text-taupe">
        <Link href="/login" className="inline-flex min-h-11 items-center font-semibold text-ink underline-offset-4 hover:underline">
          Back to sign in
        </Link>
      </p>
    </div>
  );
}

const LINK_ERRORS: Record<string, string> = {
  link: "That link has expired or was already used. Sign in, or ask for a new one.",
  busy: "Too many attempts. Please wait a few minutes and try again.",
  suspended: "This account has been suspended. Please contact us if you think this is a mistake.",
  server: "We couldn't sign you in just now. Please try again in a moment.",
};

const useNext = () => useSearchParams().get("next") ?? "";
/** Somebody on the way to paying only wants to know that nothing is lost. */
const buying = (next: string) => /^\/checkout([/?#]|$)/.test(next);
const withNext = (href: string, next: string) => (next ? `${href}?next=${encodeURIComponent(next)}` : href);

const emailProps = { type: "email", inputMode: "email", autoComplete: "email", autoCapitalize: "none", autoCorrect: "off", spellCheck: false } as const;

/* ------------------------------ Login ------------------------------ */
export function LoginForm() {
  const router = useRouter();
  const next = useNext();
  const failed = useSearchParams().get("error") ?? "";
  const [error, setError] = useState(LINK_ERRORS[failed] ?? "");
  const [unconfirmed, setUnconfirmed] = useState("");
  const { register, handleSubmit, formState } = useForm<z.infer<typeof loginSchema>>({ resolver: zodResolver(loginSchema), defaultValues: { email: "", password: "" } });

  const onSubmit = async (v: z.infer<typeof loginSchema>) => {
    setError("");
    const r = await call(signInAction({ ...v, next }));
    if (!r.ok) return setError(r.error);
    if ("unconfirmed" in r.data) return setUnconfirmed(v.email);
    router.replace(r.data.redirectTo);
    router.refresh();
  };

  if (unconfirmed) {
    return (
      <CheckEmail email={unconfirmed} title="Confirm your email" resend={() => resendConfirmationAction(unconfirmed, next)}>
        Your account is almost ready. Open the confirmation link we sent to
      </CheckEmail>
    );
  }

  return (
    <>
      {buying(next) ? <Heading title="Sign in to continue" sub="Your bag is saved. You'll go straight back to your checkout." /> : <Heading title="Welcome back" sub="Sign in to track orders and see your wishlist." />}
      <form method="post" onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
        <Notice error={error} />
        <GoogleButton next={next} onError={setError} />
        <Field label="Email address" placeholder="you@example.com" enterKeyHint="next" error={formState.errors.email?.message} {...emailProps} {...register("email")} />
        <div>
          <Field label="Password" type="password" autoComplete="current-password" enterKeyHint="go" error={formState.errors.password?.message} {...register("password")} />
          <div className="mt-2 flex justify-end">
            <Link href={withNext("/forgot-password", next)} className="min-h-11 content-center text-[14px] font-medium text-ink underline-offset-4 hover:underline">
              Forgot password?
            </Link>
          </div>
        </div>
        <Submit loading={formState.isSubmitting} label="Sign in" loadingLabel="Signing in…" />
      </form>
      <p className="mt-8 text-center text-[14px] text-taupe">
        New to Vetrillai?{" "}
        <Link href={withNext("/register", next)} className="font-semibold text-ink underline-offset-4 hover:underline">
          Create an account
        </Link>
      </p>
    </>
  );
}

/* ----------------------------- Register ---------------------------- */
const registerSchema = accountSchema
  .extend({ confirm: z.string().min(1, "Confirm your password"), terms: z.literal(true, { error: "Please accept the terms to continue" }) })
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
  const router = useRouter();
  const next = useNext();
  const [error, setError] = useState("");
  const [sentTo, setSentTo] = useState("");
  const { register, handleSubmit, formState, control } = useForm<RegisterValues>({ resolver: zodResolver(registerSchema), defaultValues: { fullName: "", email: "", phone: "", password: "", confirm: "" } });
  const pw = useWatch({ control, name: "password" }) ?? "";
  const s = strength(pw);
  const e = formState.errors;

  const onSubmit = async (v: RegisterValues) => {
    setError("");
    const r = await call(signUpAction({ fullName: v.fullName, email: v.email, phone: v.phone, password: v.password, next }));
    if (!r.ok) return setError(r.error);
    if ("checkEmail" in r.data) return setSentTo(v.email);
    router.replace(r.data.redirectTo);
    router.refresh();
  };

  if (sentTo) {
    return (
      <CheckEmail email={sentTo} title="Check your inbox" resend={() => resendConfirmationAction(sentTo, next)}>
        If this address is new here, we&apos;ve sent a confirmation link to
      </CheckEmail>
    );
  }

  return (
    <>
      <Heading title="Create your account" sub={buying(next) ? "Your bag is saved. You'll go straight back to your checkout." : "Join the circle for early access to new batches."} />
      <form method="post" onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
        <Notice error={error} />
        <GoogleButton next={next} onError={setError} />
        <Field label="Full name" autoComplete="name" autoCapitalize="words" enterKeyHint="next" error={e.fullName?.message} {...register("fullName")} />
        <Field label="Email address" placeholder="you@example.com" enterKeyHint="next" error={e.email?.message} {...emailProps} {...register("email")} />
        <Field label="Mobile number (optional)" type="tel" inputMode="numeric" autoComplete="tel-national" maxLength={10} placeholder="98765 43210" enterKeyHint="next" error={e.phone?.message} hint="For delivery questions about your orders" {...register("phone")} />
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
          <label className="flex min-h-11 cursor-pointer items-start gap-3 text-[14px] leading-relaxed text-ink/80">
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
        <Link href={withNext("/login", next)} className="font-semibold text-ink underline-offset-4 hover:underline">
          Sign in
        </Link>
      </p>
    </>
  );
}

/* -------------------------- Forgot password ------------------------- */
const forgotSchema = z.object({ email: emailField });

export function ForgotPasswordForm({ next }: { next: string }) {
  const [error, setError] = useState("");
  const [sentTo, setSentTo] = useState("");
  const { register, handleSubmit, formState } = useForm<z.infer<typeof forgotSchema>>({ resolver: zodResolver(forgotSchema), defaultValues: { email: "" } });

  const onSubmit = async (v: z.infer<typeof forgotSchema>) => {
    setError("");
    const r = await call(requestPasswordResetAction(v.email, next));
    if (r.ok) setSentTo(v.email);
    else setError(r.error);
  };

  if (sentTo) {
    return (
      <CheckEmail email={sentTo} title="Check your inbox" resend={() => requestPasswordResetAction(sentTo, next)}>
        If there&apos;s an account for it, a reset link is on its way to
      </CheckEmail>
    );
  }

  return (
    <>
      <Heading title="Reset your password" sub="Enter your account email and we'll send a secure reset link." />
      <form method="post" onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
        <Notice error={error} />
        <Field label="Email address" placeholder="you@example.com" enterKeyHint="send" error={formState.errors.email?.message} {...emailProps} {...register("email")} />
        <Submit loading={formState.isSubmitting} label="Send reset link" loadingLabel="Sending…" />
      </form>
      <p className="mt-8 text-center text-[14px] text-taupe">
        Remembered it?{" "}
        <Link href={withNext("/login", next)} className="inline-flex min-h-11 items-center font-semibold text-ink underline-offset-4 hover:underline">
          Back to sign in
        </Link>
      </p>
    </>
  );
}

/* --------------------------- Reset password -------------------------- */
const resetSchema = z
  .object({
    password: passwordField,
    confirm: z.string().min(1, "Confirm your password"),
  })
  .refine((d) => d.password === d.confirm, { path: ["confirm"], message: "Passwords don't match" });

export function ResetPasswordForm({ next }: { next: string }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const { register, handleSubmit, formState } = useForm<z.infer<typeof resetSchema>>({ resolver: zodResolver(resetSchema), defaultValues: { password: "", confirm: "" } });
  const onSubmit = async (v: z.infer<typeof resetSchema>) => {
    setError("");
    const r = await call(resetPasswordAction(v.password, next));
    if (!r.ok) return setError(r.error);
    toast.success("Password updated");
    router.replace(r.data.redirectTo);
    router.refresh();
  };
  return (
    <>
      <Heading title="Choose a new password" sub="Opened from the link in your reset email." />
      <form method="post" onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
        <Notice error={error} />
        <Field label="New password" type="password" autoComplete="new-password" enterKeyHint="next" error={formState.errors.password?.message} hint="8+ characters with an uppercase letter and a number" {...register("password")} />
        <Field label="Confirm new password" type="password" autoComplete="new-password" enterKeyHint="done" error={formState.errors.confirm?.message} {...register("confirm")} />
        <Submit loading={formState.isSubmitting} label="Update password" loadingLabel="Updating…" />
      </form>
      <p className="mt-8 text-center text-[14px] text-taupe">
        <Link href="/login" className="inline-flex min-h-11 items-center font-semibold text-ink underline-offset-4 hover:underline">
          Back to sign in
        </Link>
      </p>
    </>
  );
}

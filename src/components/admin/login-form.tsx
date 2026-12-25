"use client";

import { AlertCircle, Eye, EyeOff, Loader2 } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useActionState, useState } from "react";
import { loginAction } from "@/cms/actions";

const input = "h-11 w-full rounded-lg border border-[#EAEAEA] bg-white px-3 text-base text-[#111] outline-none transition-colors focus:border-[#111] focus:ring-2 focus:ring-black/5 sm:text-sm";

export function AdminLoginForm({ configured }: { configured: boolean }) {
  const [state, action, pending] = useActionState(loginAction, undefined);
  const [show, setShow] = useState(false);
  const next = useSearchParams().get("next") ?? "/admin";

  if (!configured) {
    return (
      <div className="space-y-3 text-sm text-[#444]">
        <p className="flex items-start gap-2 font-medium text-[#111]">
          <AlertCircle className="mt-0.5 size-4 shrink-0" /> Admin sign-in isn&apos;t configured on this server.
        </p>
        <p>
          Add <code className="rounded bg-[#F2F2F2] px-1">ADMIN_EMAIL</code>, <code className="rounded bg-[#F2F2F2] px-1">ADMIN_PASSWORD</code> and a random 32+ character <code className="rounded bg-[#F2F2F2] px-1">ADMIN_SESSION_SECRET</code> to the environment (Vercel → Project → Settings → Environment Variables, or <code className="rounded bg-[#F2F2F2] px-1">.env.local</code>), then redeploy.
        </p>
      </div>
    );
  }

  return (
    <form action={action} className="space-y-5" noValidate>
      <input type="hidden" name="next" value={next} />
      {state?.error && (
        <p role="alert" className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-[#B42318]">
          <AlertCircle className="mt-0.5 size-4 shrink-0" /> {state.error}
        </p>
      )}
      <div>
        <label htmlFor="email" className="mb-1.5 block text-[13px] font-medium text-[#111]">
          Email
        </label>
        <input id="email" name="email" type="email" required autoComplete="username" inputMode="email" autoCapitalize="none" spellCheck={false} className={input} />
      </div>
      <div>
        <label htmlFor="password" className="mb-1.5 block text-[13px] font-medium text-[#111]">
          Password
        </label>
        <div className="relative">
          <input id="password" name="password" type={show ? "text" : "password"} required autoComplete="current-password" className={`${input} pr-11`} />
          <button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? "Hide password" : "Show password"} aria-pressed={show} className="absolute top-1/2 right-1 inline-flex size-9 -translate-y-1/2 items-center justify-center text-[#666] hover:text-[#111]">
            {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        </div>
      </div>
      <button type="submit" disabled={pending} className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#111] text-sm font-medium text-white transition-colors hover:bg-black/85 disabled:opacity-60">
        {pending && <Loader2 className="size-4 animate-spin" />}
        {pending ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}

"use client";

import { ArrowRight, Check, Loader2 } from "lucide-react";
import { useId, useState } from "react";
import { toast } from "sonner";
import { call } from "@/lib/call";
import { cn } from "@/lib/utils";
import { subscribeAction } from "@/server/actions/shop";

/* This form is in the footer of every page, so it does without the form and validation libraries.
   The browser checks the address first and the server always checks it again. */
export function NewsletterForm({ tone = "light" }: { tone?: "light" | "dark" }) {
  const id = useId();
  const [state, setState] = useState<"idle" | "sending" | "done">("idle");
  const [error, setError] = useState("");
  const dark = tone === "dark";

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const input = form.elements.namedItem("email") as HTMLInputElement;
    if (!input.value.trim() || !input.validity.valid) {
      setError("Enter a valid email address");
      input.focus();
      return;
    }
    setError("");
    setState("sending");
    const r = await call(subscribeAction(input.value));
    setState(r.ok ? "done" : "idle");
    if (!r.ok) return setError(r.error);
    form.reset();
    toast.success("Welcome to the Vetrillai circle", { description: "You're on the list for new drops and studio notes." });
  };

  return (
    <form method="post" onSubmit={submit} noValidate className="w-full">
      <div className={cn("flex items-center border-b transition-colors focus-within:border-current", dark ? "border-ivory/30 text-ivory" : "border-ink/25 text-ink")}>
        <label htmlFor={id} className="sr-only">
          Email address
        </label>
        <input
          id={id}
          name="email"
          type="email"
          autoComplete="email"
          placeholder="Your email address"
          className={cn("h-12 w-full bg-transparent text-sm outline-none", dark ? "placeholder:text-ivory/70" : "placeholder:text-taupe")}
          aria-invalid={!!error}
          aria-describedby={`${id}-note`}
          onChange={() => {
            setError("");
            setState((s) => (s === "done" ? "idle" : s));
          }}
        />
        <button type="submit" disabled={state === "sending"} aria-label="Subscribe" className="group inline-flex size-11 shrink-0 items-center justify-center [&_svg]:size-4">
          {state === "sending" ? <Loader2 className="animate-spin" /> : state === "done" ? <Check /> : <ArrowRight className="transition-transform group-hover:translate-x-1" />}
        </button>
      </div>
      <p id={`${id}-note`} className={cn("mt-2 min-h-5 text-xs", error ? (dark ? "text-red-300" : "text-destructive") : dark ? "text-ivory/70" : "text-taupe")} role={error ? "alert" : undefined}>
        {error || "New drops, early access and studio notes. No spam, ever."}
      </p>
    </form>
  );
}

"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, Check, Loader2 } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { cn } from "@/lib/utils";
import { subscribeNewsletter } from "@/services/commerce";

const schema = z.object({ email: z.email("Enter a valid email address") });
type Values = z.infer<typeof schema>;

export function NewsletterForm({ tone = "light" }: { tone?: "light" | "dark" }) {
  const [done, setDone] = useState(false);
  const { register, handleSubmit, formState, reset } = useForm<Values>({ resolver: zodResolver(schema) });
  const dark = tone === "dark";

  const onSubmit = async (v: Values) => {
    await subscribeNewsletter(v.email);
    setDone(true);
    reset();
    toast.success("Welcome to the Vetrillai circle", { description: "Look out for new drops and studio notes in your inbox." });
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="w-full">
      <div className={cn("flex items-center border-b transition-colors focus-within:border-current", dark ? "border-ivory/30 text-ivory" : "border-ink/25 text-ink")}>
        <label htmlFor={`nl-${tone}`} className="sr-only">
          Email address
        </label>
        <input
          id={`nl-${tone}`}
          type="email"
          autoComplete="email"
          placeholder="Your email address"
          className={cn("h-12 w-full bg-transparent text-sm outline-none", dark ? "placeholder:text-ivory/40" : "placeholder:text-taupe")}
          aria-invalid={!!formState.errors.email}
          {...register("email")}
          onFocus={() => setDone(false)}
        />
        <button type="submit" disabled={formState.isSubmitting} aria-label="Subscribe" className="group inline-flex size-10 shrink-0 items-center justify-center">
          <AnimatePresence mode="wait" initial={false}>
            {formState.isSubmitting ? (
              <motion.span key="l" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                <Loader2 className="size-4 animate-spin" />
              </motion.span>
            ) : done ? (
              <motion.span key="d" initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ opacity: 0 }}>
                <Check className="size-4" />
              </motion.span>
            ) : (
              <motion.span key="a" initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 6 }}>
                <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
              </motion.span>
            )}
          </AnimatePresence>
        </button>
      </div>
      <p className={cn("mt-2 min-h-5 text-xs", formState.errors.email ? "text-red-400" : dark ? "text-ivory/40" : "text-taupe")} role={formState.errors.email ? "alert" : undefined}>
        {formState.errors.email?.message ?? "New drops, early access and studio notes. No spam, ever."}
      </p>
    </form>
  );
}

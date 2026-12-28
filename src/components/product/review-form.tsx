"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Star } from "lucide-react";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import type { z } from "zod";
import { call, showError } from "@/lib/call";
import { reviewSchema } from "@/lib/schemas";
import { cn } from "@/lib/utils";
import { submitReviewAction } from "@/server/actions/shop";
import { LuxeButton } from "../shared/luxe-button";

/* Loaded when someone opens "Write a review", so product pages don't carry the form libraries. */

const schema = reviewSchema.omit({ productId: true, size: true });

const FIELDS = [
  ["author", "Your name", "input"],
  ["title", "Title", "input"],
  ["body", "Your review", "textarea"],
] as const;

export default function ReviewForm({ productId, onDone }: { productId: string; onDone: () => void }) {
  const { register, handleSubmit, setValue, control, formState } = useForm<z.infer<typeof schema>>({ resolver: zodResolver(schema), defaultValues: { rating: 0, title: "", body: "", author: "" } });
  const rating = useWatch({ control, name: "rating" });
  const { errors } = formState;

  const onSubmit = handleSubmit(async (v) => {
    const r = await call(submitReviewAction({ ...v, productId }));
    if (!r.ok) return showError(r);
    onDone();
    toast.success("Thank you for your review", { description: "It appears here once our team has checked it." });
  });

  return (
    <form method="post" onSubmit={onSubmit} className="space-y-5" noValidate>
      <div>
        <p className="eyebrow">Rating</p>
        <div className="-ml-2 flex" role="radiogroup" aria-label="Rating" aria-describedby={errors.rating ? "rv-rating-err" : undefined}>
          {[1, 2, 3, 4, 5].map((n) => (
            <button type="button" key={n} role="radio" aria-checked={rating === n} aria-label={`${n} ${n === 1 ? "star" : "stars"}`} onClick={() => setValue("rating", n, { shouldValidate: true })} className="inline-flex size-11 items-center justify-center transition-transform active:scale-90">
              <Star className={cn("size-7 transition-colors", n <= rating ? "fill-clay stroke-clay" : "stroke-ink/50")} />
            </button>
          ))}
        </div>
        {errors.rating && (
          <p id="rv-rating-err" role="alert" className="mt-1 text-xs text-destructive">
            {errors.rating.message}
          </p>
        )}
      </div>
      {FIELDS.map(([k, label, el]) => {
        const props = { id: `rv-${k}`, "aria-invalid": Boolean(errors[k]), "aria-describedby": errors[k] ? `rv-${k}-err` : undefined, ...register(k) };
        return (
          <div key={k}>
            <label htmlFor={`rv-${k}`} className="eyebrow mb-2 block">
              {label}
            </label>
            {el === "input" ? (
              <input {...props} autoComplete={k === "author" ? "name" : "off"} className="h-11 w-full border border-ink/15 bg-paper px-3 text-sm outline-none focus:border-ink" />
            ) : (
              <textarea {...props} rows={4} className="w-full border border-ink/15 bg-paper p-3 text-sm outline-none focus:border-ink" />
            )}
            {errors[k] && (
              <p id={`rv-${k}-err`} role="alert" className="mt-1 text-xs text-destructive">
                {errors[k]?.message}
              </p>
            )}
          </div>
        );
      })}
      <LuxeButton type="submit" full disabled={formState.isSubmitting}>
        {formState.isSubmitting ? "Submitting…" : "Submit review"}
      </LuxeButton>
    </form>
  );
}

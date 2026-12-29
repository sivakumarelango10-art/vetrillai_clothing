"use client";

import { AnimatePresence, motion } from "motion/react";
import { BadgeCheck, Star } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { countOf, formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useSession } from "@/stores/ui";
import type { Product, ReviewSummary } from "@/types";
import { Reveal } from "../motion/reveal";
import { LuxeButton } from "../shared/luxe-button";

const ReviewForm = dynamic(() => import("./review-form"), { ssr: false });

function Stars({ value, className }: { value: number; className?: string }) {
  return (
    <span className={cn("flex", className)} role="img" aria-label={`${value} out of 5 stars`}>
      {Array.from({ length: 5 }).map((_, i) => (
        <Star key={i} className={cn("size-3.5", i < Math.round(value) ? "fill-ink stroke-ink" : "stroke-ink/25")} />
      ))}
    </span>
  );
}

export function Reviews({ product, summary }: { product: Product; summary: ReviewSummary }) {
  const pathname = usePathname();
  const signedIn = useSession((s) => Boolean(s.userId));
  const [open, setOpen] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const rated = product.reviewCount > 0;
  const { reviews, distribution } = summary;
  const count = distribution.reduce((a, b) => a + b, 0);
  const dist = [5, 4, 3, 2, 1].map((n) => ({ n, pct: count ? Math.round((distribution[n - 1] / count) * 100) : 0 }));

  return (
    <section id="reviews" className="scroll-mt-28 border-t border-ink/10 py-20 lg:py-28" aria-labelledby="reviews-title">
      <div className="container-luxe grid gap-12 lg:grid-cols-12">
        <Reveal className="lg:col-span-4">
          <p className="eyebrow text-olive">Reviews</p>
          <h2 id="reviews-title" className="display-md mt-3">
            Worn &amp; loved
          </h2>
          {rated && (
          <>
          <div className="mt-8 flex items-end gap-4">
            <span className="font-display text-7xl leading-none">{product.rating.toFixed(1)}</span>
            <div className="pb-2">
              <Stars value={product.rating} />
              <p className="mt-1 text-xs text-taupe">{countOf(product.reviewCount, "review")}</p>
            </div>
          </div>
          <ul className="mt-6 space-y-2">
            {dist.map((d) => (
              <li key={d.n} className="flex items-center gap-3 text-xs text-taupe">
                <span className="w-3">{d.n}</span>
                <span className="h-[3px] flex-1 bg-ink/10">
                  <motion.span className="block h-full bg-ink" initial={{ width: 0 }} whileInView={{ width: `${d.pct}%` }} viewport={{ once: true }} transition={{ duration: 1.2, ease: [0.22, 1, 0.36, 1] }} />
                </span>
                <span className="w-8 text-right tabular-nums">{d.pct}%</span>
              </li>
            ))}
          </ul>
          </>
          )}
          {signedIn ? (
            <LuxeButton variant="outline" className="mt-8" onClick={() => setOpen(true)}>
              Write a review
            </LuxeButton>
          ) : (
            <p className="mt-8 text-sm text-taupe">
              <Link href={`/login?next=${encodeURIComponent(pathname)}`} className="text-ink underline underline-offset-4">Sign in</Link> to write a review.
            </p>
          )}
        </Reveal>

        <div className="lg:col-span-7 lg:col-start-6">
          {reviews.length === 0 && <p className="text-sm text-taupe">No reviews yet. Be the first to share how it fits.</p>}
          <ul className="divide-y divide-ink/10">
            <AnimatePresence initial={false}>
              {(showAll ? reviews : reviews.slice(0, 3)).map((r, i) => (
                <motion.li key={r.id} layout initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }} className="py-7 first:pt-0">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Stars value={r.rating} />
                    <span className="text-xs text-taupe">{formatDate(r.date)}</span>
                  </div>
                  <p className="mt-3 font-display text-2xl">{r.title}</p>
                  <p className="mt-2 text-sm leading-relaxed text-ink/75">{r.body}</p>
                  <p className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-taupe">
                    <span className="text-ink">{r.author}</span>
                    {r.size && <span>Size {r.size}</span>}
                    {r.verified && (
                      <span className="inline-flex items-center gap-1 text-olive">
                        <BadgeCheck className="size-3.5" /> Verified buyer
                      </span>
                    )}
                  </p>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
          {reviews.length > 3 && (
            <button onClick={() => setShowAll((v) => !v)} className="eyebrow link-underline mt-4 min-h-11 text-ink">
              {showAll ? "Show fewer" : `Show all ${reviews.length} reviews`}
            </button>
          )}
        </div>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-[calc(100%-2rem)] rounded-none bg-ivory p-6 sm:max-w-lg sm:p-8">
          <DialogHeader>
            <DialogTitle className="font-display text-3xl font-medium">Write a review</DialogTitle>
            <DialogDescription>{product.name}</DialogDescription>
          </DialogHeader>
          <ReviewForm productId={product.id} onDone={() => setOpen(false)} />
        </DialogContent>
      </Dialog>
    </section>
  );
}

"use client";

import { ArrowLeft, ArrowRight } from "lucide-react";
import { motion } from "motion/react";
import { useRef } from "react";
import type { Product } from "@/types";
import { Reveal } from "../motion/reveal";
import { ProductCard } from "../product/product-card";
import { LuxeLink } from "../shared/luxe-button";

/** Horizontal product carousel with snap + arrow controls. */
export function ProductRail({ eyebrow, title, products, href, linkLabel = "View all", columns = 4, bare = false }: { eyebrow: string; title: React.ReactNode; products: Product[]; href: string; linkLabel?: string; columns?: 3 | 4; bare?: boolean }) {
  const Wrapper = bare ? "div" : "section";
  const track = useRef<HTMLDivElement>(null);
  const scroll = (dir: 1 | -1) => {
    const el = track.current;
    if (!el) return;
    el.scrollBy({ left: dir * el.clientWidth * 0.8, behavior: "smooth" });
  };
  return (
    <Wrapper className={bare ? undefined : "py-20 lg:py-28"}>
      <div className="container-luxe">
        <div className="mb-10 flex items-end justify-between gap-6">
          <Reveal>
            {eyebrow && <p className="eyebrow text-olive">{eyebrow}</p>}
            <h2 className="display-md mt-3">{title}</h2>
          </Reveal>
          <div className="flex items-center gap-3">
            <LuxeLink href={href} variant="link" className="hidden sm:inline-flex">
              {linkLabel}
            </LuxeLink>
            <div className="hidden gap-2 md:flex">
              <button onClick={() => scroll(-1)} aria-label="Previous products" className="inline-flex size-11 items-center justify-center rounded-full border border-ink/15 transition-all duration-500 hover:border-ink hover:bg-ink hover:text-ivory">
                <ArrowLeft className="size-4" />
              </button>
              <button onClick={() => scroll(1)} aria-label="Next products" className="inline-flex size-11 items-center justify-center rounded-full border border-ink/15 transition-all duration-500 hover:border-ink hover:bg-ink hover:text-ivory">
                <ArrowRight className="size-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
      <div ref={track} className="no-scrollbar container-luxe flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto pb-2 min-[375px]:scroll-px-5 sm:scroll-px-8 sm:gap-5 lg:scroll-px-12">
        {products.map((p, i) => (
          <motion.div
            key={p.id}
            className={columns === 3 ? "w-[66vw] shrink-0 snap-start sm:w-[40vw] md:w-[30vw] lg:w-[calc((100%-2*1.25rem)/3)]" : "w-[66vw] shrink-0 snap-start sm:w-[40vw] md:w-[30vw] lg:w-[calc((100%-3*1.25rem)/4)]"}
            initial={{ opacity: 0, x: 60 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.9, delay: Math.min(i, 4) * 0.08, ease: [0.22, 1, 0.36, 1] }}
          >
            <ProductCard product={p} sizes="(min-width:1024px) 25vw, 66vw" />
          </motion.div>
        ))}
      </div>
      <div className="container-luxe mt-8 sm:hidden">
        <LuxeLink href={href} variant="outline" full>
          {linkLabel}
        </LuxeLink>
      </div>
    </Wrapper>
  );
}

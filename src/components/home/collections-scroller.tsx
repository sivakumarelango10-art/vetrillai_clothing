"use client";

import { motion, useReducedMotion, useScroll, useTransform } from "motion/react";
import { ArrowUpRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { Collection } from "@/types";
import { Reveal, SplitText } from "../motion/reveal";

/** Pinned horizontal scroll of collections on desktop; native snap carousel on touch. */
export function CollectionsScroller({ collections }: { collections: Collection[] }) {
  const ref = useRef<HTMLElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  const trackRef = useRef<HTMLDivElement>(null);
  const [distance, setDistance] = useState(0);
  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;
    const measure = () => setDistance(Math.max(0, el.scrollWidth - window.innerWidth + 48));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    window.addEventListener("resize", measure);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, []);
  const x = useTransform(scrollYProgress, [0.05, 0.95], [0, -distance]);

  const Card = ({ c, i }: { c: Collection; i: number }) => (
    <Link href={`/collections/${c.slug}`} className="group relative block shrink-0 snap-start" data-cursor="Explore">
      <div className="relative aspect-[3/4] w-[78vw] overflow-hidden bg-sand sm:w-[46vw] lg:w-[30vw] xl:w-[26vw]">
        <Image src={c.image} alt={c.name} fill sizes="(min-width:1024px) 30vw, 78vw" className="object-cover transition-transform duration-[1.6s] ease-[var(--ease-luxe)] group-hover:scale-[1.07]" />
        <div className="absolute inset-0 bg-gradient-to-t from-ink/70 via-ink/5 to-transparent opacity-90 transition-opacity duration-700 group-hover:opacity-100" />
        <span className="absolute top-5 left-5 font-display text-lg text-ivory/80 italic">0{i + 1}</span>
        <div className="absolute inset-x-0 bottom-0 p-6 text-ivory">
          <h3 className="font-display text-3xl sm:text-4xl">{c.name}</h3>
          <p className="mt-2 max-h-0 overflow-hidden text-sm text-ivory/80 opacity-0 transition-all duration-700 ease-[var(--ease-luxe)] group-hover:max-h-24 group-hover:opacity-100">{c.description}</p>
          <span className="eyebrow mt-4 inline-flex items-center gap-2">
            Discover <ArrowUpRight className="size-3.5 transition-transform duration-500 group-hover:translate-x-1 group-hover:-translate-y-1" />
          </span>
        </div>
      </div>
    </Link>
  );

  return (
    <>
      {/* Desktop: pinned horizontal scroll */}
      <section id="collections" ref={ref} className="relative hidden h-[240vh] bg-paper lg:block" aria-label="Featured collections">
        <div className="sticky top-0 flex h-screen flex-col justify-center overflow-hidden">
          <div className="container-luxe mb-10 flex items-end justify-between">
            <div>
              <p className="eyebrow text-olive">Featured collections</p>
              <SplitText as="h2" text="Stories told in cloth" className="display-lg mt-4" />
            </div>
            <p className="max-w-xs text-sm text-taupe">Four edits, each built around a fabric and a feeling. Keep scrolling to wander through them.</p>
          </div>
          <motion.div ref={trackRef} style={reduce ? undefined : { x }} className="flex w-max gap-6 pl-[max(3rem,calc((100vw-1520px)/2+3rem))]">
            {collections.map((c, i) => (
              <Card key={c.slug} c={c} i={i} />
            ))}
            <div className="flex w-[26vw] shrink-0 items-center justify-center">
              <Link href="/shop" className="group text-center">
                <span className="font-display text-5xl italic">View all</span>
                <span className="mx-auto mt-4 flex size-16 items-center justify-center rounded-full border border-ink/20 transition-all duration-500 group-hover:scale-110 group-hover:bg-ink group-hover:text-ivory">
                  <ArrowUpRight className="size-5" />
                </span>
              </Link>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Mobile / tablet: snap carousel */}
      <section id="collections-mobile" className="bg-paper py-20 lg:hidden" aria-label="Featured collections">
        <div className="container-luxe">
          <Reveal>
            <p className="eyebrow text-olive">Featured collections</p>
            <h2 className="display-md mt-3">Stories told in cloth</h2>
          </Reveal>
        </div>
        <div className="no-scrollbar mt-8 flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-pl-5 px-5 pb-2 sm:scroll-pl-8 sm:px-8">
          {collections.map((c, i) => (
            <Card key={c.slug} c={c} i={i} />
          ))}
        </div>
      </section>
    </>
  );
}

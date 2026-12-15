"use client";

import { AnimatePresence, motion, useReducedMotion, useScroll, useTransform } from "motion/react";
import { ArrowDown } from "lucide-react";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { SITE } from "@/constants/site";
import { useMediaQuery } from "@/hooks/use-media-query";
import { Magnetic } from "../motion/effects";
import { EASE, SplitText } from "../motion/reveal";
import { LuxeLink } from "../shared/luxe-button";

const SLIDES = [
  { src: "/assets/products/ivory-raw-silk-set/ivory-raw-silk-set-01.webp", alt: "Ivory raw silk three-piece set with turquoise dupatta", label: "The Raw Silk Edit", href: "/product/ivory-raw-silk-three-piece-set" },
  { src: "/assets/products/noir-kalamkari-set/noir-kalamkari-set-06.webp", alt: "Noir Kalamkari three-piece set", label: "The Kalamkari Edit", href: "/product/noir-kalamkari-three-piece-set" },
  { src: "/assets/products/rose-madras-linen-coord/rose-madras-linen-coord-03.webp", alt: "Rose Madras linen co-ord", label: "Linen & Light", href: "/product/rose-madras-linen-co-ord" },
  { src: "/assets/products/plum-mulchanderi-set/plum-mulchanderi-set-01.webp", alt: "Plum mulchanderi set with ikat dupatta", label: "Handloom Heritage", href: "/product/plum-mulchanderi-three-piece-set" },
  { src: "/assets/products/midnight-madras-maxi/midnight-madras-maxi-02.webp", alt: "Midnight Madras maxi dress", label: "After Hours", href: "/product/midnight-madras-maxi" },
];

function RotatingSeal() {
  const text = "Crafted for elegance • Wear your story • ";
  return (
    <div className="relative size-28 sm:size-32">
      <motion.svg viewBox="0 0 100 100" className="absolute inset-0 size-full" animate={{ rotate: 360 }} transition={{ duration: 28, ease: "linear", repeat: Infinity }} aria-hidden>
        <defs>
          <path id="seal-circle" d="M50,50 m-38,0 a38,38 0 1,1 76,0 a38,38 0 1,1 -76,0" />
        </defs>
        <text className="fill-ink font-sans text-[7.6px] uppercase" textLength="236" lengthAdjust="spacing">
          <textPath href="#seal-circle">{text}</textPath>
        </text>
      </motion.svg>
      <div className="absolute inset-[26%] overflow-hidden rounded-full bg-ivory">
        <Image src={SITE.logo.leaf} alt="" fill sizes="64px" className="scale-125 object-cover mix-blend-multiply" />
      </div>
    </div>
  );
}

export function Hero() {
  const ref = useRef<HTMLElement>(null);
  const reduce = useReducedMotion();
  const desktop = useMediaQuery("(min-width: 1024px)");
  const [i, setI] = useState(0);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const yMain = useTransform(scrollYProgress, [0, 1], ["0%", "18%"]);
  const ySmall = useTransform(scrollYProgress, [0, 1], ["0%", "-40%"]);
  const yText = useTransform(scrollYProgress, [0, 1], ["0%", "35%"]);
  const fade = useTransform(scrollYProgress, [0, 0.7], [1, 0]);

  useEffect(() => {
    if (reduce) return;
    const t = setInterval(() => setI((v) => (v + 1) % SLIDES.length), 5200);
    return () => clearInterval(t);
  }, [reduce]);

  const slide = SLIDES[i];

  return (
    <section ref={ref} className="relative overflow-hidden bg-ivory" aria-label="Featured">
      {/* soft radial wash */}
      <div aria-hidden className="pointer-events-none absolute -top-40 -left-40 size-[680px] rounded-full bg-[radial-gradient(circle,rgba(200,181,149,0.35),transparent_65%)]" />
      <div aria-hidden className="pointer-events-none absolute right-0 bottom-0 size-[520px] rounded-full bg-[radial-gradient(circle,rgba(59,68,38,0.10),transparent_65%)]" />

      <div className="container-luxe relative grid min-h-[calc(100svh-var(--header-h)-2.25rem)] grid-cols-1 items-center gap-10 pt-6 pb-16 lg:grid-cols-12 lg:gap-6 lg:pt-10 lg:pb-20">
        {/* Visual — first on mobile */}
        <div className="relative order-1 lg:order-2 lg:col-span-6 lg:col-start-7">
          <motion.div style={reduce ? undefined : { y: yMain }} className="relative ml-auto w-full max-w-[560px]">
            <motion.div
              initial={{ clipPath: "inset(100% 0 0 0)" }}
              animate={{ clipPath: "inset(0% 0 0 0)" }}
              transition={{ duration: 1.5, delay: 0.25, ease: [0.76, 0, 0.24, 1] }}
              className="relative aspect-[4/5] overflow-hidden bg-sand sm:aspect-[3/4]"
            >
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.div
                  key={slide.src}
                  className="absolute inset-0"
                  initial={{ opacity: 0, scale: 1.12 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, transition: { delay: 1.1, duration: 0.2 } }}
                  transition={{ opacity: { duration: 1.1 }, scale: { duration: 6, ease: "easeOut" } }}
                >
                  <Image src={slide.src} alt={slide.alt} fill priority={i === 0} sizes="(min-width: 1024px) 45vw, 100vw" className="object-cover" />
                </motion.div>
              </AnimatePresence>
              <div className="absolute inset-0 bg-gradient-to-t from-ink/70 via-ink/5 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 flex flex-col items-start gap-1 p-4 text-ivory min-[375px]:p-5 sm:flex-row sm:items-end sm:justify-between sm:gap-4 sm:p-7">
                <AnimatePresence mode="wait">
                  <motion.a key={slide.label} href={slide.href} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }} transition={{ duration: 0.6, ease: EASE }} className="group">
                    <span className="eyebrow block text-ivory/75">Now showing</span>
                    <span className="mt-1 block font-display text-[1.6rem] leading-tight whitespace-nowrap italic sm:text-3xl">{slide.label}</span>
                  </motion.a>
                </AnimatePresence>
                <div className="-mb-3 -ml-1.5 flex sm:ml-0" role="tablist" aria-label="Hero slides">
                  {SLIDES.map((s, k) => (
                    <button key={s.src} role="tab" aria-selected={k === i} aria-label={s.label} onClick={() => setI(k)} className="flex h-11 items-center px-1.5">
                      <span className="relative block h-[2px] w-7 overflow-hidden bg-ivory/35 sm:w-10">
                        {k === i && <motion.span className="absolute inset-0 origin-left bg-ivory" initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: reduce ? 0 : 5.2, ease: "linear" }} />}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </motion.div>

            {/* floating secondary frame */}
            <motion.div
              style={reduce ? undefined : { y: ySmall }}
              initial={{ opacity: 0, y: 60 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 1.3, delay: 0.9, ease: EASE }}
              className="absolute -bottom-10 -left-4 hidden w-[38%] border-[6px] border-ivory shadow-[0_30px_60px_-25px_rgba(22,21,19,0.45)] sm:block lg:-left-24"
            >
              <div className="relative aspect-[3/4] overflow-hidden">
                <Image src="/assets/collections/detail-kalamkari.webp" alt="Kalamkari print detail" fill sizes="240px" className="animate-ken-burns object-cover" />
              </div>
            </motion.div>

            <motion.div initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 1, delay: 1.2, ease: EASE }} className="absolute -top-8 -right-2 sm:-right-8">
              <RotatingSeal />
            </motion.div>
          </motion.div>
        </div>

        {/* Copy */}
        <motion.div style={reduce || !desktop ? undefined : { y: yText, opacity: fade }} className="relative z-10 order-2 lg:order-1 lg:col-span-6">
          <motion.p initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5, duration: 0.8 }} className="eyebrow flex items-center gap-3 text-olive">
            <span className="h-px w-8 bg-olive sm:w-10" /> Winter ’26<span className="hidden min-[400px]:inline"> · Handpicked in Tamil Nadu</span>
          </motion.p>
          <h1 className="display-xl mt-6 text-ink">
            <SplitText text="Wear your" animateOnMount delay={0.55} />
            <SplitText text="story." animateOnMount delay={0.75} wordClassName="italic text-olive" />
          </h1>
          <motion.p initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.1, duration: 0.9, ease: EASE }} className="mt-7 max-w-md text-[15px] leading-relaxed text-ink/70">
            Kurtis, maxis and co-ord sets in breathable cotton, linen and handloom — fully lined, sized XS to XXL, and made in small batches to be worn on repeat.
          </motion.p>
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.3, duration: 0.9, ease: EASE }} className="mt-10 flex flex-wrap items-center gap-4">
            <Magnetic>
              <LuxeLink href="/shop" size="lg">
                Shop the collection
              </LuxeLink>
            </Magnetic>
            <LuxeLink href="/collections/the-kalamkari-edit" variant="link">
              Explore the Kalamkari edit
            </LuxeLink>
          </motion.div>
          <motion.dl initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.6, duration: 1 }} className="mt-14 hidden max-w-md grid-cols-3 gap-6 border-t border-ink/10 pt-6 sm:grid">
            {[
              ["14.8k", "Instagram community"],
              ["XS–XXL", "Inclusive sizing"],
              ["100%", "Fully lined pieces"],
            ].map(([v, l]) => (
              <div key={l}>
                <dt className="font-display text-3xl text-ink">{v}</dt>
                <dd className="mt-1 text-xs text-taupe">{l}</dd>
              </div>
            ))}
          </motion.dl>
        </motion.div>
      </div>

      <motion.a
        href="#collections"
        aria-label="Scroll to collections"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 2 }}
        className="absolute bottom-6 left-1/2 hidden -translate-x-1/2 flex-col items-center gap-2 text-taupe lg:flex"
      >
        <span className="eyebrow text-[11px]">Scroll</span>
        <motion.span animate={reduce ? undefined : { y: [0, 6, 0] }} transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut" }}>
          <ArrowDown className="size-4 stroke-[1.2]" />
        </motion.span>
      </motion.a>
    </section>
  );
}

"use client";

import { AnimatePresence, motion, useReducedMotion, useScroll, useTransform } from "motion/react";
import { ArrowUpRight, Quote } from "lucide-react";
import { Instagram } from "../shared/icons";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { SITE } from "@/constants/site";
import { instagramGallery, testimonials } from "@/data/content";
import type { Category, Product } from "@/types";
import { Counter, Marquee, Parallax, RevealImage } from "../motion/effects";
import { EASE, Reveal, SplitText, Stagger, StaggerItem } from "../motion/reveal";
import { NewsletterForm } from "../forms/newsletter-form";
import { ArtDirectedImage } from "../shared/art-directed-image";
import { ProductGrid } from "../product/product-grid";
import { LuxeLink } from "../shared/luxe-button";

/* ------------------------------------------------------------------ */
export function ValuesMarquee() {
  const items = ["Fully lined", "Sizes XS – XXL", "Pockets, always", "Breathable cotton & linen", "Small-batch made", "Handpicked prints"];
  return (
    <div className="border-y border-ink/10 bg-ivory py-5">
      <Marquee duration={36}>
        {items.map((t) => (
          <span key={t} className="eyebrow flex items-center gap-8 pr-8 text-ink/70">
            {t}
            <Image src={SITE.logo.leaf} alt="" width={20} height={20} className="rounded-full mix-blend-multiply" />
          </span>
        ))}
      </Marquee>
    </div>
  );
}

/* ------------------------------------------------------------------ */
export function CategoryShowcase({ categories }: { categories: Category[] }) {
  return (
    <section className="py-20 lg:py-28" aria-labelledby="cat-title">
      <div className="container-luxe">
        <div className="mb-12 grid gap-6 lg:grid-cols-2 lg:items-end">
          <Reveal>
            <p className="eyebrow text-olive">Shop by category</p>
            <h2 id="cat-title" className="display-md mt-3">
              Find your <span className="italic text-olive">silhouette</span>
            </h2>
          </Reveal>
          <Reveal delay={0.1}>
            <p className="max-w-md text-sm leading-relaxed text-taupe lg:ml-auto">Three-piece sets for celebrations, co-ords for slow weekends, maxis with pockets and the everyday kurti — each cut with the same care.</p>
          </Reveal>
        </div>
        <Stagger className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4" stagger={0.1}>
          {categories.map((c, i) => (
            <StaggerItem key={c.slug} className={i % 2 === 1 ? "lg:mt-16" : ""}>
              <Link href={`/shop?category=${c.slug}`} className="group block" data-cursor="Shop">
                <div className="relative aspect-[3/4] overflow-hidden bg-sand">
                  <Image src={c.image} alt={c.name} fill sizes="(min-width:1024px) 25vw, 50vw" className="object-cover transition-transform duration-[1.6s] ease-[var(--ease-luxe)] group-hover:scale-110" />
                  <div className="absolute inset-0 bg-ink/0 transition-colors duration-700 group-hover:bg-ink/25" />
                  <span className="absolute right-3 bottom-3 flex size-10 translate-y-3 items-center justify-center rounded-full bg-ivory text-ink opacity-0 transition-all duration-500 group-hover:translate-y-0 group-hover:opacity-100">
                    <ArrowUpRight className="size-4" />
                  </span>
                </div>
                <h3 className="mt-4 font-display text-2xl sm:text-[1.7rem]">{c.name}</h3>
                <p className="mt-1 text-xs text-taupe sm:text-sm">{c.tagline}</p>
              </Link>
            </StaggerItem>
          ))}
        </Stagger>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
export function CampaignBanner() {
  const ref = useRef<HTMLElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const y = useTransform(scrollYProgress, [0, 1], ["-14%", "14%"]);
  const scale = useTransform(scrollYProgress, [0, 0.5], [1.2, 1.02]);
  return (
    <section ref={ref} className="relative h-[88svh] min-h-[560px] overflow-hidden bg-ink text-ivory" aria-label="The Kalamkari Edit campaign">
      <motion.div className="absolute inset-[-12%_0]" style={reduce ? undefined : { y, scale }}>
        <ArtDirectedImage mobile="/assets/products/noir-kalamkari-set/noir-kalamkari-set-05.webp" desktop="/assets/banners/banner-noir-kalamkari.webp" alt="The Kalamkari Edit — noir kurta with hand-block printed shawl" mobilePosition="50% 20%" desktopPosition="50% 30%" />
      </motion.div>
      <div className="absolute inset-0 bg-gradient-to-t from-ink/85 via-ink/30 to-ink/10 md:bg-gradient-to-r md:from-ink/80 md:via-ink/40 md:to-ink/10" />
      <div className="container-luxe relative flex h-full flex-col justify-end pb-16 sm:justify-center sm:pb-0">
        <Reveal>
          <p className="eyebrow text-beige">Campaign · Winter ’26</p>
        </Reveal>
        <SplitText as="h2" text="The Kalamkari Edit" className="display-xl mt-5 max-w-3xl" />
        <Reveal delay={0.2}>
          <p className="mt-6 max-w-md text-[15px] leading-relaxed text-ivory/80">Hand-block storytelling in ink, rust and sand — noir cotton kurtas, printed shawls and pants with pockets. Limited batch.</p>
          <div className="mt-9 flex flex-wrap gap-4">
            <LuxeLink href="/collections/the-kalamkari-edit" variant="light" size="lg">
              Shop the edit
            </LuxeLink>
            <LuxeLink href="/product/noir-kalamkari-three-piece-set" variant="ghostLight" size="lg">
              The three-piece set
            </LuxeLink>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
export function BestsellersGrid({ products }: { products: Product[] }) {
  return (
    <section className="bg-paper py-20 lg:py-28">
      <div className="container-luxe">
        <div className="mb-12 text-center">
          <Reveal>
            <p className="eyebrow text-olive">Most loved</p>
          </Reveal>
          <SplitText as="h2" text="The pieces you keep coming back to" className="display-md mx-auto mt-3 max-w-2xl" />
        </div>
        <ProductGrid products={products} />
        <Reveal className="mt-14 text-center">
          <LuxeLink href="/shop?sort=popular" variant="outline" size="lg">
            Shop best sellers
          </LuxeLink>
        </Reveal>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
export function EditorialSection() {
  return (
    <section className="relative overflow-hidden py-24 lg:py-36" aria-labelledby="editorial-title">
      <div className="container-luxe grid items-center gap-12 lg:grid-cols-12 lg:gap-8">
        <div className="relative lg:col-span-5">
          <RevealImage src="/assets/products/plum-mulchanderi-set/plum-mulchanderi-set-03.webp" alt="Plum mulchanderi set with ikat dupatta, editorial portrait" sizes="(min-width:1024px) 40vw, 90vw" className="aspect-[3/4] w-full" parallax={6} />
          <Parallax speed={80} className="absolute -right-6 -bottom-16 hidden w-[46%] lg:block">
            <RevealImage src="/assets/collections/detail-ikat.webp" alt="Ikat weave detail" sizes="240px" className="aspect-square w-full border-[6px] border-ivory" delay={0.25} direction="left" />
          </Parallax>
        </div>
        <div className="lg:col-span-6 lg:col-start-7">
          <Reveal>
            <p className="eyebrow text-olive">The edit · Notes from the studio</p>
          </Reveal>
          <h2 id="editorial-title" className="display-lg mt-5">
            <SplitText text="Woven slowly," />
            <SplitText text="worn often." wordClassName="italic text-olive" delay={0.15} />
          </h2>
          <Reveal delay={0.15}>
            <p className="mt-8 max-w-lg text-[15px] leading-relaxed text-ink/70">
              Mulchanderi with a quiet sheen. Ikat that refuses to sit still. Linen that softens with every wash. We choose fabrics the way you&apos;d choose a friend — for character, comfort, and the promise of many years together.
            </p>
            <blockquote className="mt-10 border-l border-olive/40 pl-6 font-display text-2xl leading-snug text-ink italic sm:text-3xl">
              “Every piece is fully lined, because how it feels matters as much as how it looks.”
            </blockquote>
            <div className="mt-10 flex flex-wrap gap-4">
              <LuxeLink href="/collections/handloom-heritage">Discover Handloom Heritage</LuxeLink>
              <LuxeLink href="/about" variant="link">
                Our story
              </LuxeLink>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
export function BrandStory() {
  return (
    <section className="relative overflow-hidden bg-olive py-24 text-ivory lg:py-32" aria-labelledby="story-title">
      <motion.div aria-hidden className="pointer-events-none absolute -top-20 -right-24 size-[420px] animate-float opacity-[0.08] sm:size-[560px]">
        <Image src={SITE.logo.emblemLight} alt="" fill sizes="560px" className="object-contain" />
      </motion.div>
      <div className="container-luxe relative grid gap-14 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <Reveal>
            <p className="eyebrow text-beige">Our story</p>
          </Reveal>
          <h2 id="story-title" className="display-lg mt-5">
            <SplitText text="Vetrillai means the betel leaf —" />
            <SplitText text="a sign of welcome." wordClassName="italic text-beige" delay={0.2} />
          </h2>
          <Reveal delay={0.2}>
            <p className="mt-8 max-w-xl text-[15px] leading-relaxed text-ivory/75">
              In Tamil homes the vetrilai is offered to every guest who walks through the door. We started Vetrillai Clothing with the same spirit: to welcome every woman into clothes that feel generous — elegant enough for an occasion, comfortable enough for every day, and priced so you never have to choose.
            </p>
            <LuxeLink href="/about" variant="light" className="mt-10">
              Read our story
            </LuxeLink>
          </Reveal>
        </div>
        <Stagger className="grid grid-cols-2 gap-px self-end overflow-hidden border border-ivory/15 bg-ivory/15 lg:col-span-5">
          {[
            { v: 14800, s: "+", l: "Women in our Instagram community" },
            { v: 6, s: "", l: "Sizes, from XS to XXL" },
            { v: 100, s: "%", l: "Of our sets fully lined" },
            { v: 12, s: " days", l: "Maximum dispatch time" },
          ].map((x) => (
            <StaggerItem key={x.l} className="bg-olive p-6 sm:p-8">
              <p className="font-display text-4xl sm:text-5xl">
                <Counter value={x.v} suffix={x.s} format={x.v > 1000 ? (n) => `${(n / 1000).toFixed(1)}k` : undefined} />
              </p>
              <p className="mt-2 text-xs leading-relaxed text-ivory/65">{x.l}</p>
            </StaggerItem>
          ))}
        </Stagger>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
export function PromoDuo() {
  const promos = [
    { title: "Linen & Light", copy: "Madras checks for long, sunlit days.", href: "/collections/linen-and-light", img: "/assets/products/rose-madras-linen-coord/rose-madras-linen-coord-01.webp", tone: "bg-[#f3dfe3]" },
    { title: "After Hours", copy: "Pleated maxis with pockets, made to move.", href: "/collections/after-hours", img: "/assets/products/midnight-madras-maxi/midnight-madras-maxi-03.webp", tone: "bg-sand" },
  ];
  return (
    <section className="py-20 lg:py-28">
      <div className="container-luxe grid gap-5 md:grid-cols-2">
        {promos.map((p, i) => (
          <Reveal key={p.title} delay={i * 0.12}>
            <Link href={p.href} className={`group relative grid grid-cols-2 items-stretch overflow-hidden ${p.tone}`} data-cursor="Discover">
              <div className="flex flex-col justify-between p-6 sm:p-10">
                <p className="eyebrow text-ink/60">Collection</p>
                <div>
                  <h3 className="font-display text-3xl leading-none sm:text-5xl">{p.title}</h3>
                  <p className="mt-3 text-sm text-ink/65">{p.copy}</p>
                  <span className="eyebrow mt-6 inline-flex items-center gap-2">
                    Shop now <ArrowUpRight className="size-3.5 transition-transform duration-500 group-hover:translate-x-1 group-hover:-translate-y-1" />
                  </span>
                </div>
              </div>
              <div className="relative aspect-[3/4] overflow-hidden">
                <Image src={p.img} alt={p.title} fill sizes="(min-width:768px) 25vw, 50vw" className="object-cover transition-transform duration-[1.6s] ease-[var(--ease-luxe)] group-hover:scale-110" />
              </div>
            </Link>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
export function Testimonials() {
  const [i, setI] = useState(0);
  const reduce = useReducedMotion();
  useEffect(() => {
    if (reduce) return;
    const t = setInterval(() => setI((v) => (v + 1) % testimonials.length), 6500);
    return () => clearInterval(t);
  }, [reduce]);
  const t = testimonials[i];
  return (
    <section className="relative overflow-hidden bg-sand py-24 lg:py-32" aria-labelledby="testimonials-title">
      <div className="container-luxe grid gap-12 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <Reveal>
            <p className="eyebrow text-olive">Kind words</p>
            <h2 id="testimonials-title" className="display-md mt-3">
              From our <span className="italic">community</span>
            </h2>
            <p className="mt-4 max-w-xs text-sm text-taupe">Notes from women who wear Vetrillai — shared with us over DMs, WhatsApp and tagged stories.</p>
          </Reveal>
          <div className="mt-10 flex gap-2">
            {testimonials.map((x, k) => (
              <button key={x.id} onClick={() => setI(k)} aria-label={`Show testimonial ${k + 1}`} className={`h-[3px] transition-all duration-700 ${k === i ? "w-12 bg-olive" : "w-6 bg-ink/15 hover:bg-ink/35"}`} />
            ))}
          </div>
        </div>
        <div className="relative min-h-[300px] lg:col-span-8">
          <Quote className="size-12 stroke-[1] text-olive/40" aria-hidden />
          <AnimatePresence mode="wait">
            <motion.figure key={t.id} initial={{ opacity: 0, y: 24, filter: "blur(4px)" }} animate={{ opacity: 1, y: 0, filter: "blur(0px)" }} exit={{ opacity: 0, y: -24, filter: "blur(4px)" }} transition={{ duration: 0.8, ease: EASE }}>
              <blockquote className="mt-4 font-display text-3xl leading-[1.2] text-ink sm:text-[2.6rem]">“{t.quote}”</blockquote>
              <figcaption className="mt-8 flex flex-wrap items-center gap-x-4 gap-y-1">
                <span className="eyebrow text-ink">{t.author}</span>
                <span className="text-sm text-taupe">{t.location}</span>
                <span className="text-sm text-olive italic">on the {t.product}</span>
              </figcaption>
            </motion.figure>
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
export function InstagramGallery() {
  return (
    <section className="py-20 lg:py-28" aria-labelledby="ig-title">
      <div className="container-luxe mb-10 flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-end">
        <Reveal>
          <p className="eyebrow text-olive">Follow along</p>
          <h2 id="ig-title" className="display-md mt-3">
            {SITE.instagramHandle}
          </h2>
        </Reveal>
        <LuxeLink href={SITE.instagram} variant="outline" target="_blank" rel="noreferrer">
          <Instagram /> Follow on Instagram
        </LuxeLink>
      </div>
      <Stagger className="grid grid-cols-2 gap-1.5 sm:grid-cols-4 lg:grid-cols-8" stagger={0.05}>
        {instagramGallery.map((g) => (
          <StaggerItem key={g.src}>
            <a href={g.href} target="_blank" rel="noreferrer" className="group relative block aspect-[4/5] overflow-hidden bg-sand" aria-label={`Open on Instagram: ${g.alt}`}>
              <Image src={g.src} alt={g.alt} fill sizes="(min-width:1024px) 12.5vw, (min-width:640px) 25vw, 50vw" className="object-cover transition-transform duration-[1.2s] ease-[var(--ease-luxe)] group-hover:scale-110" />
              <span className="absolute inset-0 flex items-center justify-center bg-ink/0 text-ivory opacity-0 transition-all duration-500 group-hover:bg-ink/35 group-hover:opacity-100">
                <Instagram className="size-6 stroke-[1.3]" />
              </span>
            </a>
          </StaggerItem>
        ))}
      </Stagger>
    </section>
  );
}

/* ------------------------------------------------------------------ */
export function NewsletterSection() {
  return (
    <section className="relative overflow-hidden border-t border-ink/10 bg-ivory py-24 lg:py-32">
      <div aria-hidden className="pointer-events-none absolute top-1/2 left-1/2 size-[640px] -translate-x-1/2 -translate-y-1/2 opacity-[0.06]">
        <Image src={SITE.logo.emblem} alt="" fill sizes="640px" className="object-contain" />
      </div>
      <div className="container-luxe relative mx-auto max-w-2xl text-center">
        <Reveal>
          <p className="eyebrow text-olive">The Vetrillai circle</p>
        </Reveal>
        <SplitText as="h2" text="First to know, first to wear." className="display-md mt-4" />
        <Reveal delay={0.15}>
          <p className="mx-auto mt-5 max-w-md text-sm leading-relaxed text-taupe">Join for early access to limited batches, restock alerts and 10% off your first order with code WELCOME10.</p>
          <div className="mx-auto mt-10 max-w-md text-left">
            <NewsletterForm />
          </div>
        </Reveal>
      </div>
    </section>
  );
}

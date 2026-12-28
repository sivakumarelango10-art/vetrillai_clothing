"use client";

import { motion, useReducedMotion, useScroll, useTransform } from "motion/react";
import { ArrowUpRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { productsForSection } from "@/cms/catalog";
import { useCatalog } from "@/cms/client/site-context";
import type { Section } from "@/cms/schema";
import type { Collection } from "@/types";
import { cn } from "@/lib/utils";
import { ProductRail } from "../../home/product-rail";
import { Reveal, SplitText, Stagger, StaggerItem } from "../../motion/reveal";
import { ProductCard } from "../../product/product-card";
import { LuxeLink } from "../../shared/luxe-button";
import { Headline, SectionShell } from "../shell";

/* --------------------------- Featured collections --------------------------- */

function CollectionCard({ c, i }: { c: Collection; i: number }) {
  return (
    <Link href={`/collections/${c.slug}`} className="group relative block shrink-0 snap-start" data-cursor="Explore">
      <div className="relative aspect-[3/4] w-[78vw] overflow-hidden bg-sand sm:w-[46vw] lg:w-[30vw] xl:w-[26vw] [.grid_&]:w-full">
        {c.image && <Image src={c.image} alt={c.name} fill sizes="(min-width:1024px) 30vw, 78vw" className="object-cover transition-transform duration-[1.6s] ease-[var(--ease-luxe)] group-hover:scale-[1.07]" />}
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/5 to-transparent opacity-90 transition-opacity duration-700 group-hover:opacity-100" />
        <span className="absolute top-5 left-5 font-display text-lg text-white/80 italic">{String(i + 1).padStart(2, "0")}</span>
        <div className="absolute inset-x-0 bottom-0 p-6 text-white">
          <h3 className="font-display text-3xl sm:text-4xl">{c.name}</h3>
          <p className="mt-2 max-h-0 overflow-hidden text-sm text-white/80 opacity-0 transition-all duration-700 ease-[var(--ease-luxe)] group-hover:max-h-24 group-hover:opacity-100 group-focus-visible:max-h-24 group-focus-visible:opacity-100 touch:max-h-none touch:opacity-100">{c.description}</p>
          <span className="eyebrow mt-4 inline-flex items-center gap-2">
            Discover <ArrowUpRight className="size-3.5 transition-transform duration-500 group-hover:translate-x-1 group-hover:-translate-y-1" />
          </span>
        </div>
      </div>
    </Link>
  );
}

export function FeaturedCollectionsSection({ section }: { section: Section<"featuredCollections"> }) {
  const s = section.settings;
  const catalog = useCatalog();
  const collections = s.collections.length ? s.collections.map((slug) => catalog.collections.find((c) => c.slug === slug)).filter((c): c is Collection => Boolean(c)) : catalog.collections;
  const ref = useRef<HTMLElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const [distance, setDistance] = useState(0);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  const x = useTransform(scrollYProgress, [0.05, 0.95], [0, -distance]);
  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;
    const measure = () => setDistance(Math.max(0, el.scrollWidth - window.innerWidth + 48));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [collections.length]);
  if (!collections.length) return null;

  const header = (
    <>
      {s.eyebrow && <p className="eyebrow text-olive">{s.eyebrow}</p>}
      <Headline heading={s.heading} accent={s.headingAccent} className="display-lg mt-4" />
    </>
  );

  return (
    <>
      {s.layout === "scroll" ? (
        <section ref={ref} id={`section-${section.id}`} data-section-id={section.id} data-tone="light" className={cn("relative hidden h-[240vh] bg-paper lg:block", section.hideOnDesktop && "lg:hidden")} style={{ background: section.style.background || undefined }} aria-label={s.heading || "Featured collections"}>
          <div className="sticky top-0 flex h-screen flex-col justify-center overflow-hidden">
            <div className="container-luxe mb-10 flex items-end justify-between gap-10">
              <div>{header}</div>
              {s.description && <p className="max-w-xs text-sm text-taupe">{s.description}</p>}
            </div>
            <motion.div ref={trackRef} style={reduce ? undefined : { x }} className="flex w-max gap-6 pl-[max(3rem,calc((100vw-var(--container-max))/2+3rem))]">
              {collections.map((c, i) => (
                <CollectionCard key={c.slug} c={c} i={i} />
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
      ) : (
        <SectionShell section={section} className={cn("hidden bg-paper lg:block", section.hideOnDesktop && "lg:hidden")}>
          <div className="container-luxe">
            <div className="mb-10 flex items-end justify-between gap-10">
              <div>{header}</div>
              {s.description && <p className="max-w-xs text-sm text-taupe">{s.description}</p>}
            </div>
            <div className={cn("grid gap-6", collections.length >= 4 ? "grid-cols-4" : "grid-cols-3")}>
              {collections.map((c, i) => (
                <CollectionCard key={c.slug} c={c} i={i} />
              ))}
            </div>
          </div>
        </SectionShell>
      )}

      {/* Phones and tablets: native snap carousel */}
      <section data-section-id={section.id} data-tone="light" className={cn("bg-paper py-20 lg:hidden", section.hideOnMobile && "hidden")} style={{ background: section.style.background || undefined }} aria-label={s.heading || "Featured collections"}>
        <div className="container-luxe">
          <Reveal>{header}</Reveal>
        </div>
        <div className="no-scrollbar mt-8 flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-pl-5 px-4 pb-2 min-[375px]:px-5 sm:scroll-pl-8 sm:px-8">
          {collections.map((c, i) => (
            <CollectionCard key={c.slug} c={c} i={i} />
          ))}
        </div>
      </section>
    </>
  );
}

/* ------------------------------ Product showcase ------------------------------ */

const COLS_D = { 3: "lg:grid-cols-3", 4: "lg:grid-cols-4" } as const;
const COLS_M = { 1: "grid-cols-1", 2: "grid-cols-2" } as const;

export function ProductsSection({ section }: { section: Section<"products"> }) {
  const s = section.settings;
  const catalog = useCatalog();
  const products = productsForSection(catalog, s);
  if (!products.length) return null;

  if (s.layout === "carousel") {
    return (
      <SectionShell section={section}>
        <ProductRail
          bare
          eyebrow={s.eyebrow}
          title={<Headline as="span" heading={s.heading} accent={s.headingAccent} className="contents" />}
          products={products}
          href={s.link.href || "/shop"}
          linkLabel={s.link.label || "View all"}
          columns={s.columnsDesktop}
        />
      </SectionShell>
    );
  }

  const centered = s.alignHeading === "center";
  return (
    <SectionShell section={section}>
      <div className="container-luxe">
        <div className={cn("mb-12", centered && "text-center")}>
          {s.eyebrow && (
            <Reveal>
              <p className="eyebrow text-olive">{s.eyebrow}</p>
            </Reveal>
          )}
          {s.heading && (s.headingAccent ? <Headline heading={s.heading} accent={s.headingAccent} className={cn("display-md mt-3", centered && "mx-auto max-w-2xl")} /> : <SplitText as="h2" text={s.heading} className={cn("display-md mt-3", centered && "mx-auto max-w-2xl")} />)}
        </div>
        <div className={cn("grid gap-x-3 gap-y-10 sm:gap-x-5 md:grid-cols-3", COLS_M[s.columnsMobile], COLS_D[s.columnsDesktop])}>
          {products.map((p, i) => (
            <motion.div key={p.id} initial={{ opacity: 0, y: 40 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.15 }} transition={{ duration: 0.8, delay: (i % s.columnsDesktop) * 0.08, ease: [0.22, 1, 0.36, 1] }}>
              <ProductCard product={p} />
            </motion.div>
          ))}
        </div>
        {s.link.label && (
          <Reveal className={cn("mt-14", centered && "text-center")}>
            <LuxeLink href={s.link.href || "/shop"} variant="outline" size="lg">
              {s.link.label}
            </LuxeLink>
          </Reveal>
        )}
      </div>
    </SectionShell>
  );
}

/* ------------------------------ Category showcase ------------------------------ */

const CAT_COLS = { 2: "lg:grid-cols-2", 3: "lg:grid-cols-3", 4: "lg:grid-cols-4" } as const;

export function CategoriesSection({ section }: { section: Section<"categories"> }) {
  const s = section.settings;
  const catalog = useCatalog();
  const cats = s.categories.length ? s.categories.map((slug) => catalog.categories.find((c) => c.slug === slug)).filter((c): c is (typeof catalog.categories)[number] => Boolean(c)) : catalog.categories;
  if (!cats.length) return null;
  return (
    <SectionShell section={section}>
      <div className="container-luxe">
        <div className="mb-12 grid gap-6 lg:grid-cols-2 lg:items-end">
          <Reveal>
            {s.eyebrow && <p className="eyebrow text-olive">{s.eyebrow}</p>}
            <Headline heading={s.heading} accent={s.headingAccent} className="display-md mt-3" />
          </Reveal>
          {s.description && (
            <Reveal delay={0.1}>
              <p className="max-w-md text-sm leading-relaxed text-taupe lg:ml-auto">{s.description}</p>
            </Reveal>
          )}
        </div>
        <Stagger className={cn("grid grid-cols-2 gap-3 sm:gap-5", CAT_COLS[s.columnsDesktop])} stagger={0.1}>
          {cats.map((c, i) => (
            <StaggerItem key={c.slug} className={s.stagger && i % 2 === 1 ? "lg:mt-16" : ""}>
              <Link href={`/shop?category=${c.slug}`} className="group block" data-cursor="Shop">
                <div className="relative aspect-[var(--card-aspect)] overflow-hidden bg-sand">
                  {c.image && <Image src={c.image} alt={c.name} fill sizes="(min-width:1024px) 25vw, 50vw" className="object-cover object-[50%_20%] transition-transform duration-[1.6s] ease-[var(--ease-luxe)] group-hover:scale-110" />}
                  <div className="absolute inset-0 bg-black/0 transition-colors duration-700 group-hover:bg-black/25" />
                  <span className="absolute right-3 bottom-3 flex size-10 translate-y-3 items-center justify-center rounded-full bg-ivory text-ink opacity-0 transition-all duration-500 group-hover:translate-y-0 group-hover:opacity-100">
                    <ArrowUpRight className="size-4" />
                  </span>
                </div>
                <h3 className="mt-4 font-display text-2xl sm:text-[1.7rem]">{c.name}</h3>
                {c.tagline && <p className="mt-1 text-xs text-taupe sm:text-sm">{c.tagline}</p>}
              </Link>
            </StaggerItem>
          ))}
        </Stagger>
      </div>
    </SectionShell>
  );
}

"use client";

import { motion, useReducedMotion, useScroll, useTransform } from "motion/react";
import { ArrowUpRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { Section } from "@/cms/schema";
import { cn } from "@/lib/utils";
import { Marquee } from "../../motion/effects";
import { Reveal, SplitText } from "../../motion/reveal";
import { ArtDirectedImage } from "../../shared/art-directed-image";
import { LuxeLink } from "../../shared/luxe-button";
import { SectionShell } from "../shell";

const VH = { "60": "60svh", "75": "75svh", "90": "88svh" } as const;
const POS = { center: "50% 50%", top: "50% 20%", bottom: "50% 80%" } as const;
const ALIGN = { left: "items-start text-left", center: "items-center text-center mx-auto", right: "items-end text-right ml-auto" } as const;

/* ------------------------------ Promotional banner ------------------------------ */

export function PromoBannerSection({ section }: { section: Section<"promoBanner"> }) {
  const s = section.settings;
  const ref = useRef<HTMLElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const y = useTransform(scrollYProgress, [0, 1], ["-12%", "12%"]);
  const scale = useTransform(scrollYProgress, [0, 0.5], [1.18, 1.02]);
  const desktop = s.desktopImage || s.mobileImage;
  const mobile = s.mobileImage || s.desktopImage;
  return (
    <section
      ref={ref}
      id={`section-${section.id}`} data-section-id={section.id}
      data-tone="dark"
      aria-label={s.heading || "Promotion"}
      className={cn("relative h-[var(--pb-m)] min-h-[480px] overflow-hidden bg-ink text-ivory lg:h-[var(--pb-d)] lg:min-h-[560px]", section.hideOnMobile && "max-lg:hidden", section.hideOnDesktop && "lg:hidden")}
      style={{ "--pb-m": VH[s.heightMobile], "--pb-d": VH[s.heightDesktop] } as React.CSSProperties}
    >
      {desktop && (
        <motion.div className="absolute inset-[-12%_0]" style={reduce || !s.parallax ? undefined : { y, scale }}>
          <ArtDirectedImage mobile={mobile} desktop={desktop} alt={s.alt} mobilePosition={POS[s.imagePosition]} desktopPosition={POS[s.imagePosition]} />
        </motion.div>
      )}
      <div
        aria-hidden
        className="absolute inset-0"
        style={{
          background:
            s.align === "center"
              ? `rgba(0,0,0,${s.overlayOpacity / 100})`
              : `linear-gradient(${s.align === "right" ? "to left" : "to right"}, rgba(0,0,0,${s.overlayOpacity / 100}), rgba(0,0,0,${s.overlayOpacity / 250}) 60%, rgba(0,0,0,0.05))`,
        }}
      />
      <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent md:hidden" />
      <div className={cn("container-luxe relative flex h-full flex-col justify-end pb-16 sm:justify-center sm:pb-0")}>
        <div className={cn("flex max-w-3xl flex-col", ALIGN[s.align])}>
          {s.eyebrow && (
            <Reveal>
              <p className="eyebrow text-beige">{s.eyebrow}</p>
            </Reveal>
          )}
          {s.heading && <SplitText as="h2" text={s.heading} className="display-xl mt-5" />}
          <Reveal delay={0.2} className={cn("flex flex-col", ALIGN[s.align])}>
            {s.description && <p className="body-lg mt-6 max-w-md text-ivory/85">{s.description}</p>}
            {(s.primaryCta.label || s.secondaryCta.label) && (
              <div className="mt-9 flex flex-wrap gap-4">
                {s.primaryCta.label && (
                  <LuxeLink href={s.primaryCta.href || "/shop"} variant="light" size="lg">
                    {s.primaryCta.label}
                  </LuxeLink>
                )}
                {s.secondaryCta.label && (
                  <LuxeLink href={s.secondaryCta.href || "/shop"} variant="ghostLight" size="lg">
                    {s.secondaryCta.label}
                  </LuxeLink>
                )}
              </div>
            )}
          </Reveal>
        </div>
      </div>
    </section>
  );
}

/* --------------------------------- Promo tiles --------------------------------- */

export function PromoGridSection({ section }: { section: Section<"promoGrid"> }) {
  const items = section.settings.items;
  if (!items.length) return null;
  return (
    <SectionShell section={section}>
      <div className={cn("container-luxe grid gap-5", items.length === 1 ? "" : items.length === 3 ? "md:grid-cols-3" : "md:grid-cols-2")}>
        {items.map((p, i) => (
          <Reveal key={p.id} delay={i * 0.1}>
            <Link href={p.href || "/shop"} className="group relative grid grid-cols-2 items-stretch overflow-hidden bg-sand text-ink" style={{ background: p.background || undefined }} data-cursor="Discover">
              <div className="flex flex-col justify-between p-6 sm:p-10">
                {p.eyebrow && <p className="eyebrow text-ink/60">{p.eyebrow}</p>}
                <div>
                  <h3 className="font-display text-3xl leading-none sm:text-5xl">{p.title}</h3>
                  {p.copy && <p className="mt-3 text-sm text-ink/65">{p.copy}</p>}
                  <span className="eyebrow mt-6 inline-flex items-center gap-2">
                    Shop now <ArrowUpRight className="size-3.5 transition-transform duration-500 group-hover:translate-x-1 group-hover:-translate-y-1" />
                  </span>
                </div>
              </div>
              <div className="relative aspect-[3/4] overflow-hidden">
                {p.image && <Image src={p.image} alt={p.title} fill sizes="(min-width:768px) 25vw, 50vw" className="object-cover transition-transform duration-[1.6s] ease-[var(--ease-luxe)] group-hover:scale-110" />}
              </div>
            </Link>
          </Reveal>
        ))}
      </div>
    </SectionShell>
  );
}

/* ----------------------------------- Ticker ----------------------------------- */

export function MarqueeSection({ section }: { section: Section<"marquee"> }) {
  const s = section.settings;
  if (!s.items.length) return null;
  return (
    <div id={`section-${section.id}`} data-section-id={section.id} className={cn("border-y border-ink/10 bg-ivory py-5", section.hideOnMobile && "max-lg:hidden", section.hideOnDesktop && "lg:hidden")} style={{ background: section.style.background || undefined }}>
      <Marquee duration={s.speedSeconds}>
        {s.items.map((t, i) => (
          <span key={`${t}-${i}`} className="eyebrow flex items-center gap-8 pr-8 text-ink/70">
            {t}
            <Image src="/assets/logo/vetrillai-leaf-square.png" alt="" width={20} height={20} className="rounded-full mix-blend-multiply" />
          </span>
        ))}
      </Marquee>
    </div>
  );
}

/* --------------------------------- Video banner --------------------------------- */

export function VideoBannerSection({ section }: { section: Section<"videoBanner"> }) {
  const s = section.settings;
  const reduce = useReducedMotion();
  return (
    <section id={`section-${section.id}`} data-section-id={section.id} data-tone="dark" aria-label={s.heading || "Video"} className={cn("relative overflow-hidden bg-ink text-ivory", section.hideOnMobile && "max-lg:hidden", section.hideOnDesktop && "lg:hidden")} style={{ height: VH[s.height], minHeight: 440 }}>
      {s.video && !reduce ? (
        <video className="absolute inset-0 h-full w-full object-cover" src={s.video} poster={s.poster || undefined} autoPlay muted loop playsInline preload="metadata" aria-hidden />
      ) : (
        s.poster && <Image src={s.poster} alt="" fill sizes="100vw" className="object-cover" />
      )}
      <div aria-hidden className="absolute inset-0 bg-black" style={{ opacity: s.overlayOpacity / 100 }} />
      <div className="container-luxe relative flex h-full flex-col justify-center">
        <div className={cn("flex max-w-2xl flex-col", ALIGN[s.align])}>
          {s.eyebrow && <p className="eyebrow text-beige">{s.eyebrow}</p>}
          {s.heading && <SplitText as="h2" text={s.heading} className="display-lg mt-4" />}
          {s.description && <p className="body-lg mt-5 max-w-md text-ivory/85">{s.description}</p>}
          {s.cta.label && (
            <LuxeLink href={s.cta.href || "/shop"} variant="light" size="lg" className="mt-8">
              {s.cta.label}
            </LuxeLink>
          )}
        </div>
      </div>
    </section>
  );
}

/* ---------------------------------- Countdown ---------------------------------- */

function useRemaining(endsAt: string) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, []);
  const end = Date.parse(endsAt);
  if (now === null || Number.isNaN(end)) return null;
  const ms = Math.max(0, end - now);
  return { ms, d: Math.floor(ms / 86400000), h: Math.floor(ms / 3600000) % 24, m: Math.floor(ms / 60000) % 60, s: Math.floor(ms / 1000) % 60 };
}

export function CountdownSection({ section }: { section: Section<"countdown"> }) {
  const s = section.settings;
  const r = useRemaining(s.endsAt);
  const ended = r !== null && r.ms === 0;
  return (
    <SectionShell section={section} className="bg-sand">
      <div className="container-luxe flex flex-col items-center text-center">
        {s.eyebrow && <p className="eyebrow text-olive [[data-tone=dark]_&]:text-beige">{s.eyebrow}</p>}
        {s.heading && <h2 className="display-md mt-3 max-w-3xl">{s.heading}</h2>}
        {s.description && <p className="body-md mt-4 max-w-xl opacity-75">{s.description}</p>}
        {ended ? (
          <p className="mt-10 font-display text-3xl italic">{s.expiredText}</p>
        ) : (
          <div className="mt-10 grid grid-cols-4 gap-3 sm:gap-6" role="timer" aria-live="off" aria-label="Time remaining">
            {(["d", "h", "m", "s"] as const).map((k) => (
              <div key={k} className="min-w-16 border border-current/15 px-3 py-4 sm:min-w-24 sm:px-5">
                <p className="font-display text-4xl tabular-nums sm:text-6xl">{r ? String(r[k]).padStart(2, "0") : "--"}</p>
                <p className="mt-1 text-[11px] font-semibold tracking-[0.16em] uppercase opacity-75">{{ d: "Days", h: "Hours", m: "Minutes", s: "Seconds" }[k]}</p>
              </div>
            ))}
          </div>
        )}
        {s.cta.label && !ended && (
          <LuxeLink href={s.cta.href || "/shop"} size="lg" className="mt-10">
            {s.cta.label}
          </LuxeLink>
        )}
      </div>
    </SectionShell>
  );
}

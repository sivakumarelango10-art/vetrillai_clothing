"use client";

import { AnimatePresence, motion, useReducedMotion, useScroll, useTransform } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { Section } from "@/cms/schema";
import { useMediaQuery } from "@/hooks/use-media-query";
import { cn } from "@/lib/utils";
import { Magnetic } from "../../motion/effects";
import { EASE, SplitText } from "../../motion/reveal";
import { ArtDirectedImage } from "../../shared/art-directed-image";
import { LuxeLink } from "../../shared/luxe-button";

const HEIGHT: Record<string, string> = { auto: "auto", "60": "60svh", "75": "75svh", "90": "90svh", "100": "100svh" };
const HEADING: Record<string, string> = { md: "2.4rem", lg: "clamp(2.6rem, 9vw, 3.4rem)", xl: "clamp(2.85rem, 12vw, 4.6rem)" };
const HEADING_D: Record<string, string> = { md: "clamp(2.75rem, 3.5vw, 3.6rem)", lg: "clamp(3.5rem, 5vw, 5.5rem)", xl: "clamp(4.75rem, 7.2vw, 8.25rem)" };
const ALIGN = { left: "text-left items-start", center: "text-center items-center", right: "text-right items-end" } as const;
const ALIGN_LG = { left: "lg:text-left lg:items-start", center: "lg:text-center lg:items-center", right: "lg:text-right lg:items-end" } as const;
const POS: Record<string, string> = { center: "50% 50%", top: "50% 15%", bottom: "50% 85%", left: "20% 50%", right: "80% 50%" };

function SlideImage({ slide, priority, sizes, position }: { slide: Section<"hero">["settings"]["slides"][number]; priority: boolean; sizes: string; position: string }) {
  if (!slide.desktopImage) return <div className="absolute inset-0 bg-sand" />;
  if (slide.mobileImage) return <ArtDirectedImage mobile={slide.mobileImage} desktop={slide.desktopImage} alt={slide.alt} priority={priority} mobilePosition={position} desktopPosition={position} />;
  return <Image src={slide.desktopImage} alt={slide.alt} fill priority={priority} sizes={sizes} className="object-cover" style={{ objectPosition: position }} />;
}

function RotatingSeal({ text }: { text: string }) {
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
        <Image src="/assets/logo/vetrillai-leaf-square.png" alt="" fill sizes="64px" className="scale-125 object-cover mix-blend-multiply" />
      </div>
    </div>
  );
}

function useSlides(count: number, seconds: number) {
  const reduce = useReducedMotion();
  const [i, setI] = useState(0);
  useEffect(() => {
    if (reduce || count < 2 || seconds <= 0) return;
    const t = setInterval(() => setI((v) => (v + 1) % count), seconds * 1000);
    return () => clearInterval(t);
  }, [reduce, count, seconds]);
  return [Math.min(i, Math.max(0, count - 1)), setI] as const;
}

function Copy({ s, onDark }: { s: Section<"hero">["settings"]; onDark: boolean }) {
  const reveal = s.animation === "reveal";
  const fade = s.animation !== "none";
  const textStyle = s.textColor ? { color: s.textColor } : undefined;
  const headingStyle = { "--hs-m": HEADING[s.headingSizeMobile], "--hs-d": HEADING_D[s.headingSizeDesktop] } as React.CSSProperties;
  const enter = (delay: number) => (fade ? { initial: { opacity: 0, y: 14 }, animate: { opacity: 1, y: 0 }, transition: { delay, duration: 0.8, ease: EASE } } : {});
  return (
    <div className={cn("flex flex-col", ALIGN[s.alignMobile], ALIGN_LG[s.alignDesktop])} style={textStyle}>
      {s.eyebrow && (
        <motion.p {...enter(0.4)} className={cn("eyebrow flex items-center gap-3", onDark ? "text-ivory/85" : "text-olive")}>
          <span className={cn("h-px w-8 sm:w-10", onDark ? "bg-ivory/70" : "bg-olive")} /> {s.eyebrow}
        </motion.p>
      )}
      <h1 className="sec-heading mt-6 font-display leading-[0.94] font-[number:var(--heading-weight)]" style={headingStyle}>
        {reveal ? (
          <>
            {s.heading && <SplitText text={s.heading} animateOnMount delay={0.45} />}
            {s.headingAccent && <SplitText text={s.headingAccent} animateOnMount delay={0.65} wordClassName={cn("italic", !s.textColor && (onDark ? "text-beige" : "text-olive"))} />}
          </>
        ) : (
          <>
            {s.heading && <span className="block">{s.heading}</span>}
            {s.headingAccent && <span className={cn("block italic", !s.textColor && (onDark ? "text-beige" : "text-olive"))}>{s.headingAccent}</span>}
          </>
        )}
      </h1>
      {s.description && (
        <motion.p {...enter(0.9)} className={cn("body-lg mt-7 max-w-md", onDark ? "text-ivory/85" : "text-ink/70")}>
          {s.description}
        </motion.p>
      )}
      {(s.primaryCta.label || s.secondaryCta.label) && (
        <motion.div {...enter(1.1)} className="mt-10 flex flex-wrap items-center gap-4">
          {s.primaryCta.label && (
            <Magnetic>
              <LuxeLink href={s.primaryCta.href || "/shop"} size="lg" variant={onDark ? "light" : "primary"}>
                {s.primaryCta.label}
              </LuxeLink>
            </Magnetic>
          )}
          {s.secondaryCta.label && (
            <LuxeLink href={s.secondaryCta.href || "/"} variant="link" className={onDark ? "text-ivory" : undefined}>
              {s.secondaryCta.label}
            </LuxeLink>
          )}
        </motion.div>
      )}
      {s.stats.length > 0 && (
        <motion.dl {...enter(1.4)} className={cn("mt-14 hidden max-w-md grid-cols-3 gap-6 border-t pt-6 sm:grid", onDark ? "border-ivory/20" : "border-ink/10")}>
          {s.stats.map((st) => (
            <div key={st.id}>
              <dt className="font-display text-3xl">{st.value}</dt>
              <dd className={cn("mt-1 text-xs", onDark ? "text-ivory/70" : "text-taupe")}>{st.label}</dd>
            </div>
          ))}
        </motion.dl>
      )}
    </div>
  );
}

function SlideDots({ slides, i, setI, seconds }: { slides: Section<"hero">["settings"]["slides"]; i: number; setI: (n: number) => void; seconds: number }) {
  const reduce = useReducedMotion();
  if (slides.length < 2) return null;
  return (
    <div className="-mb-3 -ml-1.5 flex sm:ml-0" role="tablist" aria-label="Hero slides">
      {slides.map((s, k) => (
        <button key={s.id} role="tab" aria-selected={k === i} aria-label={s.label || `Slide ${k + 1}`} onClick={() => setI(k)} className="flex h-11 items-center px-1.5">
          <span className="relative block h-[2px] w-7 overflow-hidden bg-ivory/35 sm:w-10">
            {k === i && <motion.span className="absolute inset-0 origin-left bg-ivory" initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: reduce || seconds <= 0 ? 0 : seconds, ease: "linear" }} />}
          </span>
        </button>
      ))}
    </div>
  );
}

export function HeroSection({ section }: { section: Section<"hero"> }) {
  const s = section.settings;
  const ref = useRef<HTMLElement>(null);
  const reduce = useReducedMotion();
  const desktop = useMediaQuery("(min-width: 1024px)");
  const [i, setI] = useSlides(s.slides.length, s.autoplaySeconds);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const yMain = useTransform(scrollYProgress, [0, 1], ["0%", "18%"]);
  const ySmall = useTransform(scrollYProgress, [0, 1], ["0%", "-40%"]);
  const yText = useTransform(scrollYProgress, [0, 1], ["0%", "35%"]);
  const fadeOut = useTransform(scrollYProgress, [0, 0.7], [1, 0]);
  const slide = s.slides[i];
  const position = POS[s.imagePosition];
  const heightVars = { "--h-m": HEIGHT[s.heightMobile], "--h-d": HEIGHT[s.heightDesktop] } as React.CSSProperties;
  const overlay = s.overlayOpacity / 100;
  const visible = section.hideOnMobile ? "max-lg:hidden" : section.hideOnDesktop ? "lg:hidden" : "";

  const caption = slide && (slide.label || s.slides.length > 1) && (
    <div className="absolute inset-x-0 bottom-0 flex flex-col items-start gap-1 p-4 text-ivory min-[375px]:p-5 sm:flex-row sm:items-end sm:justify-between sm:gap-4 sm:p-7">
      <AnimatePresence mode="wait">
        {slide.label ? (
          <motion.div key={slide.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }} transition={{ duration: 0.6, ease: EASE }}>
            <Link href={slide.href || "#"} className="group block">
              <span className="eyebrow block text-ivory/75">Now showing</span>
              <span className="mt-1 block font-display text-[1.6rem] leading-tight whitespace-nowrap italic sm:text-3xl">{slide.label}</span>
            </Link>
          </motion.div>
        ) : (
          <span />
        )}
      </AnimatePresence>
      <SlideDots slides={s.slides} i={i} setI={setI} seconds={s.autoplaySeconds} />
    </div>
  );

  const slides = (sizes: string) => (
    <AnimatePresence mode="popLayout" initial={false}>
      {slide && (
        <motion.div
          key={slide.id}
          className="absolute inset-0"
          initial={s.animation === "none" ? false : { opacity: 0, scale: 1.08 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, transition: { delay: 1.1, duration: 0.2 } }}
          transition={{ opacity: { duration: 1.1 }, scale: { duration: 6, ease: "easeOut" } }}
        >
          <SlideImage slide={slide} priority={i === 0} sizes={sizes} position={position} />
        </motion.div>
      )}
    </AnimatePresence>
  );

  /* ---------------------- Full-bleed & centered ---------------------- */
  if (s.layout !== "editorial") {
    const centered = s.layout === "centered";
    return (
      <section ref={ref} id={`section-${section.id}`} data-section-id={section.id} data-tone="dark" aria-label="Featured" className={cn("relative overflow-hidden bg-ink text-ivory", visible)} style={heightVars}>
        <div className="absolute inset-0">{slides("100vw")}</div>
        <div aria-hidden className="absolute inset-0" style={{ background: s.overlayColor || "#000", opacity: overlay }} />
        <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent" />
        <div
          className={cn(
            "container-luxe relative flex min-h-[max(var(--h-m),520px)] flex-col pt-24 pb-24 lg:min-h-[max(var(--h-d),560px)]",
            centered ? "items-center justify-center" : "justify-end",
          )}
        >
          <div className={cn("w-full", centered ? "max-w-3xl" : "max-w-2xl", !centered && s.alignDesktop === "right" && "lg:ml-auto", !centered && s.alignDesktop === "center" && "lg:mx-auto")}>
            <Copy s={centered ? { ...s, alignDesktop: "center", alignMobile: "center" } : s} onDark />
          </div>
        </div>
        <div className="absolute inset-x-0 bottom-0">{caption}</div>
      </section>
    );
  }

  /* ----------------------------- Editorial ---------------------------- */
  return (
    <section ref={ref} id={`section-${section.id}`} data-section-id={section.id} data-tone="light" aria-label="Featured" className={cn("relative overflow-hidden bg-ivory", visible)} style={{ ...heightVars, background: section.style.background || undefined }}>
      <div aria-hidden className="pointer-events-none absolute -top-40 -left-40 size-[680px] rounded-full bg-[radial-gradient(circle,color-mix(in_oklab,var(--color-beige)_35%,transparent),transparent_65%)]" />
      <div aria-hidden className="pointer-events-none absolute right-0 bottom-0 size-[520px] rounded-full bg-[radial-gradient(circle,color-mix(in_oklab,var(--color-olive)_10%,transparent),transparent_65%)]" />

      <div className="container-luxe relative grid grid-cols-1 items-center gap-10 pt-6 pb-16 [min-height:calc(var(--h-m)-var(--header-h)-2.25rem)] lg:grid-cols-12 lg:gap-6 lg:pt-10 lg:pb-20 lg:[min-height:calc(var(--h-d)-var(--header-h)-2.25rem)]">
        <div className={cn("relative order-1 lg:order-2 lg:col-span-6", s.alignDesktop === "right" ? "lg:order-1" : "lg:col-start-7")}>
          <motion.div style={reduce ? undefined : { y: yMain }} className="relative ml-auto w-full max-w-[560px]">
            <motion.div
              initial={s.animation === "reveal" ? { clipPath: "inset(100% 0 0 0)" } : s.animation === "fade" ? { opacity: 0 } : false}
              animate={{ clipPath: "inset(0% 0 0 0)", opacity: 1 }}
              transition={{ duration: 1.5, delay: 0.2, ease: [0.76, 0, 0.24, 1] }}
              className="relative aspect-[4/5] overflow-hidden bg-sand sm:aspect-[3/4]"
            >
              {slides("(min-width: 1024px) 45vw, 100vw")}
              <div aria-hidden className="absolute inset-0" style={{ background: `linear-gradient(to top, ${s.overlayColor || "#000"} 0%, transparent 55%)`, opacity: Math.max(0.15, overlay * 2) }} />
              {caption}
            </motion.div>

            {s.detailImage && (
              <motion.div
                style={reduce ? undefined : { y: ySmall }}
                initial={{ opacity: 0, y: 60 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 1.3, delay: 0.9, ease: EASE }}
                className="absolute -bottom-10 -left-4 hidden w-[38%] border-[6px] border-ivory shadow-[0_30px_60px_-25px_rgba(22,21,19,0.45)] sm:block lg:-left-24"
              >
                <div className="relative aspect-[3/4] overflow-hidden">
                  <Image src={s.detailImage} alt="" fill sizes="240px" className="animate-ken-burns object-cover" />
                </div>
              </motion.div>
            )}

            {s.showSeal && (
              <motion.div initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 1, delay: 1.2, ease: EASE }} className="absolute -top-8 -right-2 sm:-right-8">
                <RotatingSeal text={s.sealText} />
              </motion.div>
            )}
          </motion.div>
        </div>

        <motion.div style={reduce || !desktop ? undefined : { y: yText, opacity: fadeOut }} className={cn("relative z-10 order-2 lg:col-span-6", s.alignDesktop === "right" ? "lg:order-2" : "lg:order-1")}>
          <Copy s={s} onDark={false} />
        </motion.div>
      </div>
    </section>
  );
}

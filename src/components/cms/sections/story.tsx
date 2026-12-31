"use client";

import { motion } from "motion/react";
import Image from "next/image";
import { useFollowers } from "@/cms/client/site-context";
import type { Section } from "@/cms/schema";
import { formatFollowers } from "@/lib/followers";
import { cn } from "@/lib/utils";
import { Counter, Parallax, RevealImage } from "../../motion/effects";
import { EASE, Reveal, SplitText, Stagger, StaggerItem } from "../../motion/reveal";
import { LuxeLink } from "../../shared/luxe-button";
import { Headline, Paragraphs, SectionShell, resolveTone } from "../shell";

/* ---------------------------------- Editorial ---------------------------------- */

export function EditorialSection({ section }: { section: Section<"editorial"> }) {
  const s = section.settings;
  const dark = resolveTone(section.style) === "dark";
  const right = s.imageSide === "right";
  return (
    <SectionShell section={section} className="overflow-hidden">
      <div className="container-luxe grid items-center gap-12 lg:grid-cols-12 lg:gap-8">
        {s.mainImage && (
          <div className={cn("relative lg:col-span-5", right && "lg:order-2 lg:col-start-8")}>
            <RevealImage src={s.mainImage} alt={s.heading || "Editorial photograph"} sizes="(min-width:1024px) 40vw, 90vw" className="aspect-[3/4] w-full" parallax={6} />
            {s.detailImage && (
              <Parallax speed={80} className={cn("absolute -bottom-16 hidden w-[46%] lg:block", right ? "-left-6" : "-right-6")}>
                <RevealImage src={s.detailImage} alt="" sizes="240px" className="aspect-square w-full border-[6px] border-ivory" delay={0.25} direction={right ? "right" : "left"} />
              </Parallax>
            )}
          </div>
        )}
        <div className={cn(s.mainImage ? "lg:col-span-6" : "lg:col-span-8 lg:col-start-3", s.mainImage && !right && "lg:col-start-7", right && "lg:order-1")}>
          {s.eyebrow && (
            <Reveal>
              <p className={cn("eyebrow", dark ? "text-beige" : "text-olive")}>{s.eyebrow}</p>
            </Reveal>
          )}
          {(s.heading || s.headingAccent) && (
            <h2 className="display-lg mt-5">
              {s.heading && <SplitText text={s.heading} />}
              {s.headingAccent && <SplitText text={s.headingAccent} wordClassName={cn("italic", dark ? "text-beige" : "text-olive")} delay={0.15} />}
            </h2>
          )}
          <Reveal delay={0.15}>
            {s.body && <Paragraphs text={s.body} className={cn("body-md mt-8 max-w-lg", dark ? "text-ivory/80" : "text-ink/70")} />}
            {s.quote && <blockquote className={cn("mt-10 border-l pl-6 font-display text-2xl leading-snug italic sm:text-3xl", dark ? "border-ivory/30" : "border-olive/40")}>{s.quote}</blockquote>}
            {(s.primaryCta.label || s.secondaryCta.label) && (
              <div className="mt-10 flex flex-wrap gap-4">
                {s.primaryCta.label && (
                  <LuxeLink href={s.primaryCta.href || "/"} variant={dark ? "light" : "primary"}>
                    {s.primaryCta.label}
                  </LuxeLink>
                )}
                {s.secondaryCta.label && (
                  <LuxeLink href={s.secondaryCta.href || "/"} variant="link" className={dark ? "text-ivory" : undefined}>
                    {s.secondaryCta.label}
                  </LuxeLink>
                )}
              </div>
            )}
          </Reveal>
        </div>
      </div>
    </SectionShell>
  );
}

/* ---------------------------------- Brand story ---------------------------------- */

function Stat({ value, suffix, label, compact, followers }: { value: number; suffix: string; label: string; compact: boolean; followers?: boolean }) {
  const count = useFollowers();
  return (
    <>
      <p className="font-display text-4xl sm:text-5xl">
        {followers ? <Counter value={count} format={formatFollowers} /> : <Counter value={value} suffix={suffix} kilo={compact} />}
      </p>
      <p className="mt-2 text-xs leading-relaxed opacity-65">{label}</p>
    </>
  );
}

export function BrandStorySection({ section }: { section: Section<"brandStory"> }) {
  const s = section.settings;
  const dark = resolveTone(section.style) === "dark";
  return (
    <SectionShell section={section} className="overflow-hidden">
      {s.watermark && (
        <motion.div aria-hidden className="pointer-events-none absolute -top-20 -right-24 size-[420px] animate-float opacity-[0.08] sm:size-[560px]">
          <Image src={dark ? "/assets/logo/vetrillai-emblem-light.png" : "/assets/logo/vetrillai-emblem.png"} alt="" fill sizes="560px" className="object-contain" />
        </motion.div>
      )}
      <div className="container-luxe relative grid gap-14 lg:grid-cols-12">
        <div className={s.stats.length ? "lg:col-span-7" : "lg:col-span-9"}>
          {s.eyebrow && (
            <Reveal>
              <p className={cn("eyebrow", dark ? "text-beige" : "text-olive")}>{s.eyebrow}</p>
            </Reveal>
          )}
          <h2 className="display-lg mt-5">
            {s.heading && <SplitText text={s.heading} />}
            {s.headingAccent && <SplitText text={s.headingAccent} wordClassName={cn("italic", dark ? "text-beige" : "text-olive")} delay={0.2} />}
          </h2>
          <Reveal delay={0.2}>
            {s.body && <Paragraphs text={s.body} className="body-md mt-8 max-w-xl opacity-80" />}
            {s.cta.label && (
              <LuxeLink href={s.cta.href || "/about"} variant={dark ? "light" : "primary"} className="mt-10">
                {s.cta.label}
              </LuxeLink>
            )}
          </Reveal>
        </div>
        {s.stats.length > 0 && (
          <Stagger className={cn("grid grid-cols-2 gap-px self-end overflow-hidden border lg:col-span-5", dark ? "border-ivory/15 bg-ivory/15" : "border-ink/10 bg-ink/10")}>
            {s.stats.map((x) => (
              <StaggerItem key={x.id} className="p-6 sm:p-8" style={{ background: section.style.background || "var(--color-ivory)" }}>
                <Stat {...x} />
              </StaggerItem>
            ))}
          </Stagger>
        )}
      </div>
    </SectionShell>
  );
}

/* --------------------------------- Image + text --------------------------------- */

export function ImageTextSection({ section }: { section: Section<"imageText"> }) {
  const s = section.settings;
  const dark = resolveTone(section.style) === "dark";
  const right = s.imageSide === "right";
  return (
    <SectionShell section={section}>
      <div className="container-luxe grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
        {s.image && (
          <div className={cn(right && "lg:order-2", s.stackOnMobile === "textFirst" && "order-2 lg:order-none", right && s.stackOnMobile === "textFirst" && "lg:order-2")}>
            <div style={{ aspectRatio: s.imageRatio.replace("/", " / ") }}>
              <RevealImage src={s.image} alt={s.alt} sizes="(min-width:1024px) 50vw, 100vw" className="h-full w-full" />
            </div>
          </div>
        )}
        <Reveal className={cn("max-w-xl", right && "lg:order-1")}>
          {s.eyebrow && <p className={cn("eyebrow", dark ? "text-beige" : "text-olive")}>{s.eyebrow}</p>}
          <Headline heading={s.heading} accent={s.headingAccent} className="display-md mt-4" />
          {s.body && <Paragraphs text={s.body} className={cn("body-md mt-6", dark ? "text-ivory/80" : "text-ink/70")} />}
          {s.cta.label && (
            <LuxeLink href={s.cta.href || "/shop"} variant={dark ? "light" : "primary"} className="mt-9">
              {s.cta.label}
            </LuxeLink>
          )}
        </Reveal>
      </div>
    </SectionShell>
  );
}

/* ---------------------------------- Text block ---------------------------------- */

const WIDTH = { narrow: "max-w-2xl", medium: "max-w-3xl", wide: "max-w-5xl" } as const;

export function RichTextSection({ section }: { section: Section<"richText"> }) {
  const s = section.settings;
  const center = s.align === "center";
  return (
    <SectionShell section={section}>
      <div className={cn("container-luxe")}>
        <Reveal className={cn(WIDTH[s.width], center && "mx-auto text-center")}>
          {s.eyebrow && <p className="eyebrow text-olive [[data-tone=dark]_&]:text-beige">{s.eyebrow}</p>}
          <Headline heading={s.heading} accent={s.headingAccent} className="display-md mt-3" />
          {s.body && (
            <div className="mt-6 space-y-4">
              <Paragraphs text={s.body} className="body-md opacity-80" />
            </div>
          )}
        </Reveal>
      </div>
    </SectionShell>
  );
}

/* ---------------------------------- Page header ---------------------------------- */

export function PageHeaderSection({ section }: { section: Section<"pageHeader"> }) {
  const s = section.settings;
  const center = s.align === "center";
  return (
    <SectionShell section={section}>
      <div className="container-luxe">
        <header className={cn("max-w-3xl", center && "mx-auto text-center")}>
          {s.eyebrow && (
            <motion.p initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }} className="eyebrow text-olive [[data-tone=dark]_&]:text-beige">
              {s.eyebrow}
            </motion.p>
          )}
          <h1 className="display-lg mt-4">
            {s.heading && <SplitText text={s.heading} animateOnMount delay={0.1} />}
            {s.headingAccent && <SplitText text={s.headingAccent} animateOnMount delay={0.25} wordClassName="italic text-olive" />}
          </h1>
          {s.intro && (
            <motion.p initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4, duration: 0.8, ease: EASE }} className="body-lg mt-6 opacity-75">
              {s.intro}
            </motion.p>
          )}
        </header>
      </div>
    </SectionShell>
  );
}

/* --------------------------------- Values & numbers --------------------------------- */

export function FeaturesSection({ section }: { section: Section<"features"> }) {
  const s = section.settings;
  return (
    <SectionShell section={section}>
      <div className="container-luxe">
        {(s.eyebrow || s.heading) && (
          <Reveal className="mb-14">
            {s.eyebrow && <p className="eyebrow text-olive [[data-tone=dark]_&]:text-beige">{s.eyebrow}</p>}
            <Headline heading={s.heading} accent={s.headingAccent} className="display-md mt-3" />
          </Reveal>
        )}
        {s.items.length > 0 && (
          <Stagger className="grid gap-px bg-current/10 sm:grid-cols-2 lg:grid-cols-4">
            {s.items.map((v, i) => (
              <StaggerItem key={v.id} className="p-8" style={{ background: section.style.background || "var(--color-ivory)" }}>
                <span className="font-display text-5xl text-beige">{String(i + 1).padStart(2, "0")}</span>
                <h3 className="mt-6 font-display text-2xl">{v.title}</h3>
                {v.body && <p className="mt-3 text-sm leading-relaxed opacity-65">{v.body}</p>}
              </StaggerItem>
            ))}
          </Stagger>
        )}
        {s.stats.length > 0 && (
          <div className="mt-20 grid grid-cols-2 gap-8 border-t border-current/10 pt-12 lg:grid-cols-4">
            {s.stats.map((x) => (
              <div key={x.id}>
                <Stat {...x} />
              </div>
            ))}
          </div>
        )}
      </div>
    </SectionShell>
  );
}

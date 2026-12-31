"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Clock, Mail, MapPin, Phone, Quote } from "lucide-react";
import Image from "next/image";
import { useEffect, useState } from "react";
import { useSite } from "@/cms/client/site-context";
import type { Section } from "@/cms/schema";
import { cn, newTab } from "@/lib/utils";
import { NewsletterForm } from "../../forms/newsletter-form";
import { EASE, Reveal, SplitText, Stagger, StaggerItem } from "../../motion/reveal";
import { Followers } from "../../shared/followers";
import { Instagram, WhatsApp } from "../../shared/icons";
import { LuxeLink } from "../../shared/luxe-button";
import { Headline, SectionShell, resolveTone } from "../shell";

/* --------------------------------- Testimonials --------------------------------- */

export function TestimonialsSection({ section }: { section: Section<"testimonials"> }) {
  const s = section.settings;
  const items = useSite().library.testimonials.filter((t) => t.visible);
  const reduce = useReducedMotion();
  const dark = resolveTone(section.style) === "dark";
  const [i, setI] = useState(0);
  useEffect(() => {
    if (reduce || items.length < 2 || s.autoplaySeconds <= 0) return;
    const t = setInterval(() => setI((v) => (v + 1) % items.length), s.autoplaySeconds * 1000);
    return () => clearInterval(t);
  }, [reduce, items.length, s.autoplaySeconds]);
  if (!items.length) return null;
  const t = items[i % items.length];
  return (
    <SectionShell section={section} className="overflow-hidden">
      <div className="container-luxe grid gap-12 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <Reveal>
            {s.eyebrow && <p className={cn("eyebrow", dark ? "text-beige" : "text-olive")}>{s.eyebrow}</p>}
            <Headline heading={s.heading} accent={s.headingAccent} className="display-md mt-3" />
            {s.description && <p className="mt-4 max-w-xs text-sm opacity-65">{s.description}</p>}
          </Reveal>
          {items.length > 1 && (
            <div className="mt-8 flex">
              {items.map((x, k) => (
                <button key={x.id} onClick={() => setI(k)} aria-label={`Show testimonial ${k + 1}`} className="flex h-11 min-w-11 items-center px-1">
                  <span className={cn("block h-[3px] transition-all duration-700", k === i % items.length ? "w-12 bg-olive" : "w-6 bg-current/20 hover:bg-current/40")} />
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="relative min-h-[300px] lg:col-span-8">
          <Quote className="size-12 stroke-[1] text-olive/40" aria-hidden />
          <AnimatePresence mode="wait">
            <motion.figure key={t.id} initial={{ opacity: 0, y: 24, filter: "blur(4px)" }} animate={{ opacity: 1, y: 0, filter: "blur(0px)" }} exit={{ opacity: 0, y: -24, filter: "blur(4px)" }} transition={{ duration: 0.7, ease: EASE }}>
              <blockquote className="mt-4 font-display text-3xl leading-[1.2] sm:text-[2.6rem]">“{t.quote}”</blockquote>
              <figcaption className="mt-8 flex flex-wrap items-center gap-x-4 gap-y-1">
                <span className="eyebrow">{t.author}</span>
                {t.location && <span className="text-sm opacity-75">{t.location}</span>}
                {t.product && <span className={cn("text-sm italic", dark ? "text-beige" : "text-olive")}>on the {t.product}</span>}
              </figcaption>
            </motion.figure>
          </AnimatePresence>
        </div>
      </div>
    </SectionShell>
  );
}

/* ----------------------------------- Instagram ----------------------------------- */

const IG_COLS = { 4: "lg:grid-cols-4", 6: "lg:grid-cols-6", 8: "lg:grid-cols-8" } as const;

export function InstagramSection({ section }: { section: Section<"instagram"> }) {
  const s = section.settings;
  const site = useSite();
  const posts = site.library.social.filter((p) => p.visible);
  if (!posts.length) return null;
  return (
    <SectionShell section={section}>
      <div className="container-luxe mb-10 flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-end">
        <Reveal>
          {s.eyebrow && <p className="eyebrow text-olive [[data-tone=dark]_&]:text-beige">{s.eyebrow}</p>}
          <Headline heading={s.heading || site.settings.store.instagramHandle} accent={s.headingAccent} className="display-md mt-3" />
          {site.settings.store.instagram && (
            <a href={site.settings.store.instagram} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-2 text-sm opacity-75 transition-opacity hover:opacity-100 touch:min-h-11">
              <Instagram className="size-4" /> <Followers />
            </a>
          )}
        </Reveal>
        {s.buttonLabel && site.settings.store.instagram && (
          <LuxeLink href={site.settings.store.instagram} variant="outline" target="_blank" rel="noreferrer">
            <Instagram /> {s.buttonLabel}
          </LuxeLink>
        )}
      </div>
      <Stagger className={cn("grid grid-cols-2 gap-1.5 sm:grid-cols-4", IG_COLS[s.columnsDesktop])} stagger={0.05}>
        {posts.map((g) => (
          <StaggerItem key={g.id}>
            <a href={g.href || site.settings.store.instagram} target="_blank" rel="noreferrer" className="group relative block aspect-[4/5] overflow-hidden bg-sand" aria-label={`Open on Instagram: ${g.alt || "post"}`}>
              <Image src={g.image} alt={g.alt} fill sizes="(min-width:1024px) 12.5vw, (min-width:640px) 25vw, 50vw" className="object-cover transition-transform duration-[1.2s] ease-[var(--ease-luxe)] group-hover:scale-110" />
              <span className="absolute inset-0 flex items-center justify-center bg-black/0 text-white opacity-0 transition-all duration-500 group-hover:bg-black/35 group-hover:opacity-100">
                <Instagram className="size-6 stroke-[1.3]" />
              </span>
            </a>
          </StaggerItem>
        ))}
      </Stagger>
    </SectionShell>
  );
}

/* ---------------------------------- Newsletter ---------------------------------- */

export function NewsletterSection({ section }: { section: Section<"newsletter"> }) {
  const s = section.settings;
  const dark = resolveTone(section.style) === "dark";
  return (
    <SectionShell section={section} className="overflow-hidden border-t border-current/10">
      {s.showEmblem && (
        <div aria-hidden className="pointer-events-none absolute top-1/2 left-1/2 size-[640px] -translate-x-1/2 -translate-y-1/2 opacity-[0.06]">
          <Image src={dark ? "/assets/logo/vetrillai-emblem-light.png" : "/assets/logo/vetrillai-emblem.png"} alt="" fill sizes="640px" className="object-contain" />
        </div>
      )}
      <div className="container-luxe relative mx-auto max-w-2xl text-center">
        {s.eyebrow && (
          <Reveal>
            <p className={cn("eyebrow", dark ? "text-beige" : "text-olive")}>{s.eyebrow}</p>
          </Reveal>
        )}
        {s.heading && <SplitText as="h2" text={s.heading} className="display-md mt-4" />}
        <Reveal delay={0.15}>
          {s.description && <p className="mx-auto mt-5 max-w-md text-sm leading-relaxed opacity-65">{s.description}</p>}
          <div className="mx-auto mt-10 max-w-md text-left">
            <NewsletterForm tone={dark ? "dark" : "light"} />
          </div>
        </Reveal>
      </div>
    </SectionShell>
  );
}

/* ------------------------------------ Contact ------------------------------------ */

const CHANNEL_ICON = { instagram: Instagram, whatsapp: WhatsApp, email: Mail, phone: Phone, address: MapPin, hours: Clock } as const;

export function ContactSection({ section }: { section: Section<"contact"> }) {
  const s = section.settings;
  const { whatsapp } = useSite().settings.store;
  return (
    <SectionShell section={section}>
      <div className="container-luxe grid gap-16 lg:grid-cols-12">
        <div className={s.showForm ? "lg:col-span-5" : "lg:col-span-8"}>
          {s.eyebrow && <p className="eyebrow text-olive">{s.eyebrow}</p>}
          {s.heading && <SplitText as="h1" text={s.heading} animateOnMount delay={0.1} className="display-lg mt-4" />}
          {s.intro && <p className="body-lg mt-6 text-ink/70">{s.intro}</p>}
          <ul className="mt-12 space-y-6">
            {s.channels.map((c, i) => {
              const Icon = CHANNEL_ICON[c.kind];
              const href = c.href || (c.kind === "whatsapp" ? whatsapp : "");
              return (
                <li key={c.id}>
                  <Reveal delay={i * 0.06} className="flex items-start gap-4">
                    <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-sand text-olive">
                      <Icon className="size-5 stroke-[1.3]" />
                    </span>
                    <div>
                      <p className="eyebrow">{c.label}</p>
                      {href ? (
                        <a href={href} {...newTab(href)} className="link-underline mt-0.5 inline-flex min-h-11 items-center text-sm text-ink/80">
                          {c.value}
                        </a>
                      ) : (
                        <p className="mt-1 text-sm text-ink/80">{c.value}</p>
                      )}
                    </div>
                  </Reveal>
                </li>
              );
            })}
          </ul>
        </div>
        {s.showForm && (
          <div className="lg:col-span-6 lg:col-start-7">
            <Reveal className="border border-ink/10 bg-paper p-8 sm:p-12">
              <WhatsApp className="size-9 text-olive" />
              <h2 className="mt-5 font-display text-3xl leading-tight">Chat with us on WhatsApp</h2>
              <p className="mt-3 text-sm text-ink/70">For sizing, delivery and order questions. Have your order number ready if it&apos;s about an order.</p>
              <LuxeLink href={whatsapp} size="lg" className="mt-8 max-sm:w-full">
                <WhatsApp /> Open WhatsApp
              </LuxeLink>
            </Reveal>
          </div>
        )}
      </div>
    </SectionShell>
  );
}

"use client";

import Image from "next/image";
import type { Section, SectionStyle } from "@/cms/schema";
import { cn } from "@/lib/utils";

/* Shared wrapper for every CMS section: background, overlay, text tone,
   responsive spacing and per-device visibility. */

const PAD_MOBILE: Record<SectionStyle["paddingMobile"], string> = { none: "0rem", sm: "2.5rem", md: "4rem", lg: "5.5rem" };
const MIN_HEIGHT: Record<SectionStyle["minHeightDesktop"], string> = { auto: "0px", "50": "50svh", "75": "75svh", "100": "100svh" };
const PAD_DESKTOP: Record<SectionStyle["paddingDesktop"], string> = { none: "0rem", sm: "3.5rem", md: "6rem", lg: "8rem", xl: "11rem" };

function isDark(hex: string) {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) return false;
  const n = parseInt(m[1], 16);
  const lum = (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  return lum < 0.5;
}

export function resolveTone(style: SectionStyle, fallback: "light" | "dark" = "light") {
  if (style.tone === "light") return "light";
  if (style.tone === "dark") return "dark";
  if (style.backgroundImage && style.overlay >= 35) return "dark";
  if (style.background) return isDark(style.background) ? "dark" : "light";
  return fallback;
}

export function SectionShell({
  section,
  edgeToEdge = false,
  className,
  children,
  as: Tag = "section",
  label,
}: {
  section: Section;
  edgeToEdge?: boolean;
  className?: string;
  children: React.ReactNode;
  as?: "section" | "div";
  label?: string;
}) {
  const s = section.style;
  const tone = resolveTone(s);
  const style = {
    background: s.background || undefined,
    "--pad-m": edgeToEdge && s.paddingMobile === "md" ? "0rem" : PAD_MOBILE[s.paddingMobile],
    "--pad-d": edgeToEdge && s.paddingDesktop === "md" ? "0rem" : PAD_DESKTOP[s.paddingDesktop],
    "--mh-m": MIN_HEIGHT[s.minHeightMobile],
    "--mh-d": MIN_HEIGHT[s.minHeightDesktop],
  } as React.CSSProperties;
  return (
    <Tag
      id={`section-${section.id}`}
      data-section-id={section.id}
      data-section-type={section.type}
      data-tone={tone}
      aria-label={label}
      style={style}
      className={cn(
        "sec-pad relative",
        (s.minHeightDesktop !== "auto" || s.minHeightMobile !== "auto") && "sec-tall",
        tone === "dark" && "text-ivory",
        section.hideOnMobile && "max-lg:hidden",
        section.hideOnDesktop && "lg:hidden",
        s.backgroundImage && "overflow-hidden",
        className,
      )}
    >
      {s.backgroundImage && (
        <>
          <Image src={s.backgroundImage} alt="" aria-hidden fill sizes="100vw" className="-z-0 object-cover" />
          {s.overlay > 0 && <div aria-hidden className="absolute inset-0 bg-black" style={{ opacity: s.overlay / 100 }} />}
        </>
      )}
      <div className={cn(s.backgroundImage && "relative")}>{children}</div>
    </Tag>
  );
}

/** Two-tone heading: “Heading <em>accent</em>”. */
export function Headline({ heading, accent, className, as: Tag = "h2" }: { heading: string; accent?: string; className?: string; as?: "h1" | "h2" | "span" }) {
  if (!heading && !accent) return null;
  return (
    <Tag className={className}>
      {heading}
      {heading && accent ? " " : ""}
      {accent && <span className="text-olive italic [[data-tone=dark]_&]:text-beige">{accent}</span>}
    </Tag>
  );
}

/** Splits plain text on blank lines into paragraphs (no HTML is ever rendered). */
export function Paragraphs({ text, className }: { text: string; className?: string }) {
  const parts = text.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  return (
    <>
      {parts.map((p, i) => (
        <p key={i} className={className}>
          {p}
        </p>
      ))}
    </>
  );
}

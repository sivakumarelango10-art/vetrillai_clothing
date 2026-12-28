import { z } from "zod";
import { accentHex, hexColor } from "./primitives";

/* Storefront design tokens. The admin panel never reads these —
   it keeps its own fixed white/black palette. */

export const FONT_KEYS = ["cormorant", "playfair", "bodoni", "dmserif", "manrope", "dmsans", "inter", "jost"] as const;
export type FontKey = (typeof FONT_KEYS)[number];

export const FONT_LABELS: Record<FontKey, { label: string; kind: "serif" | "sans" }> = {
  cormorant: { label: "Cormorant Garamond", kind: "serif" },
  playfair: { label: "Playfair Display", kind: "serif" },
  bodoni: { label: "Bodoni Moda", kind: "serif" },
  dmserif: { label: "DM Serif Display", kind: "serif" },
  manrope: { label: "Manrope", kind: "sans" },
  dmsans: { label: "DM Sans", kind: "sans" },
  inter: { label: "Inter", kind: "sans" },
  jost: { label: "Jost", kind: "sans" },
};

const font = z.enum(FONT_KEYS);

export const themeSchema = z.object({
  colors: z
    .object({
      primary: hexColor.default("#3b4426"),
      secondary: hexColor.default("#161513"),
      accent: hexColor.default("#c8b595"),
      background: hexColor.default("#f7f3ec"),
      surface: hexColor.default("#fbf9f5"),
      muted: hexColor.default("#ede6da"),
      text: hexColor.default("#161513"),
      mutedText: hexColor.default("#6e675d"),
      heading: hexColor.default("#161513"),
      border: hexColor.default("#e2d9cb"),
      buttonBg: hexColor.default("#161513"),
      buttonText: hexColor.default("#f7f3ec"),
      sale: accentHex.default("#945735"),
      footerBg: hexColor.default("#161513"),
      footerText: hexColor.default("#f7f3ec"),
    })
    .prefault({}),
  typography: z
    .object({
      headingFont: font.default("cormorant"),
      bodyFont: font.default("manrope"),
      navFont: font.default("manrope"),
      productFont: font.default("cormorant"),
      buttonFont: font.default("manrope"),
      bodySize: z.number().min(13).max(19).default(15),
      headingWeight: z.number().min(300).max(700).default(500),
      headingScale: z.number().min(0.75).max(1.35).default(1),
      lineHeight: z.number().min(1.3).max(2).default(1.65),
      headingTracking: z.number().min(-0.05).max(0.08).default(-0.015),
      navTracking: z.number().min(0).max(0.3).default(0.14),
      buttonTracking: z.number().min(0).max(0.3).default(0.14),
      uppercaseButtons: z.boolean().default(true),
    })
    .prefault({}),
  layout: z
    .object({
      containerWidth: z.number().min(1080).max(1920).default(1520),
      radius: z.number().min(0).max(24).default(4),
      buttonShape: z.enum(["square", "rounded", "pill"]).default("square"),
      cardStyle: z.enum(["minimal", "bordered", "elevated"]).default("minimal"),
      imageRatio: z.enum(["3/4", "4/5", "2/3", "1/1"]).default("3/4"),
      sectionSpacing: z.enum(["compact", "comfortable", "spacious"]).default("comfortable"),
      gridColumnsDesktop: z.union([z.literal(3), z.literal(4)]).default(4),
      gridColumnsMobile: z.union([z.literal(1), z.literal(2)]).default(2),
      headerHeightDesktop: z.number().min(56).max(110).default(72),
      headerHeightMobile: z.number().min(48).max(80).default(60),
      grain: z.boolean().default(true),
      customCursor: z.boolean().default(true),
      introAnimation: z.boolean().default(true),
    })
    .prefault({}),
});
export type ThemeSettings = z.infer<typeof themeSchema>;

export const THEME_PRESETS: { name: string; colors: Partial<ThemeSettings["colors"]> }[] = [
  { name: "Vetrillai Olive (default)", colors: {} },
  {
    name: "Monochrome",
    colors: { primary: "#111111", secondary: "#111111", accent: "#d9d9d9", background: "#ffffff", surface: "#fafafa", muted: "#f1f1f1", text: "#111111", mutedText: "#666666", heading: "#111111", border: "#e6e6e6", buttonBg: "#111111", buttonText: "#ffffff", sale: "#b42318", footerBg: "#111111", footerText: "#ffffff" },
  },
  {
    name: "Terracotta",
    colors: { primary: "#9a4a2f", secondary: "#2b1d17", accent: "#e3c4a8", background: "#faf4ee", surface: "#fffaf5", muted: "#f1e4d6", text: "#2b1d17", mutedText: "#7a6658", heading: "#2b1d17", border: "#ead9c8", buttonBg: "#2b1d17", buttonText: "#faf4ee", sale: "#9a4a2f", footerBg: "#2b1d17", footerText: "#faf4ee" },
  },
  {
    name: "Indigo Handloom",
    colors: { primary: "#24345c", secondary: "#141b2e", accent: "#c9b98f", background: "#f5f4f0", surface: "#fbfaf7", muted: "#e7e5dd", text: "#141b2e", mutedText: "#5d6273", heading: "#141b2e", border: "#dcdad0", buttonBg: "#24345c", buttonText: "#f5f4f0", sale: "#a1452f", footerBg: "#141b2e", footerText: "#f5f4f0" },
  },
  {
    name: "Blush Festive",
    colors: { primary: "#8a3a4f", secondary: "#2a1a1f", accent: "#e9c7c9", background: "#fdf6f5", surface: "#fffafa", muted: "#f5e3e2", text: "#2a1a1f", mutedText: "#7d6266", heading: "#2a1a1f", border: "#efdcdb", buttonBg: "#8a3a4f", buttonText: "#fdf6f5", sale: "#b03a2e", footerBg: "#2a1a1f", footerText: "#fdf6f5" },
  },
];

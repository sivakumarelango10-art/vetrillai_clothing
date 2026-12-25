import { z } from "zod";
import { cta, id, imageSrc, isoDate, linkHref, optionalHex, text } from "./primitives";

/* ---------------------------- Header ---------------------------- */

export const navChild = z.object({
  id,
  label: text(60),
  href: linkHref,
  visible: z.boolean().default(true),
});

export const navItem = z.object({
  id,
  label: text(60),
  href: linkHref.default(""),
  visible: z.boolean().default(true),
  /** link: plain link · dropdown: small list · mega: full-width panel with categories + collection images */
  type: z.enum(["link", "dropdown", "mega"]).default("link"),
  external: z.boolean().default(false),
  children: z.array(navChild).max(20).default([]),
  megaCollections: z.array(z.string()).max(4).default([]),
});
export type NavItem = z.infer<typeof navItem>;

export const announcement = z.object({
  id,
  text: text(140),
  href: linkHref.default(""),
  startsAt: isoDate.default(""),
  endsAt: isoDate.default(""),
});

export const headerSchema = z.object({
  logo: imageSrc.default("/assets/logo/vetrillai-wordmark-text.png"),
  logoAlt: text(80).default("Vetrillai Clothing"),
  mobileLogo: imageSrc.default(""),
  logoWidthDesktop: z.number().min(80).max(360).default(200),
  logoWidthMobile: z.number().min(60).max(240).default(130),
  layout: z.enum(["logo-center", "logo-left"]).default("logo-center"),
  navAlignment: z.enum(["left", "center", "right"]).default("left"),
  sticky: z.boolean().default(true),
  hideOnScroll: z.boolean().default(true),
  background: optionalHex.default(""),
  textColor: optionalHex.default(""),
  icons: z
    .object({ search: z.boolean().default(true), account: z.boolean().default(true), wishlist: z.boolean().default(true), cart: z.boolean().default(true) })
    .prefault({}),
  announcementBar: z
    .object({
      enabled: z.boolean().default(true),
      background: optionalHex.default(""),
      textColor: optionalHex.default(""),
      rotateSeconds: z.number().min(2).max(20).default(4),
      messages: z.array(announcement).max(10).default([]),
    })
    .prefault({}),
  navigation: z.array(navItem).max(12).default([]),
  mobileMenu: z
    .object({
      showSearch: z.boolean().default(true),
      showCategories: z.boolean().default(true),
      tagline: text(80).default("Wear Your Story"),
    })
    .prefault({}),
});
export type HeaderSettings = z.infer<typeof headerSchema>;

/* ---------------------------- Footer ---------------------------- */

export const footerLink = z.object({ id, label: text(60), href: linkHref });

export const SOCIAL_PLATFORMS = ["instagram", "facebook", "youtube", "whatsapp", "pinterest", "x"] as const;

export const footerSchema = z.object({
  /** split: brand left + links right · stacked: brand above a row of columns · centered: everything centred */
  layout: z.enum(["split", "stacked", "centered"]).default("split"),
  logo: imageSrc.default("/assets/logo/vetrillai-emblem-light.png"),
  background: optionalHex.default(""),
  textColor: optionalHex.default(""),
  accentColor: optionalHex.default("#c8b595"),
  description: text(200).default("Crafted for elegance. Stylish, comfortable, affordable."),
  descriptionAccent: text(120).default(""),
  columns: z
    .array(z.object({ id, title: text(40), links: z.array(footerLink).max(12).default([]) }))
    .max(5)
    .default([]),
  social: z.array(z.object({ id, platform: z.enum(SOCIAL_PLATFORMS), url: linkHref })).max(8).default([]),
  contact: z
    .object({ address: text(120).default(""), email: text(120).default(""), phone: text(40).default(""), note: text(120).default("") })
    .prefault({}),
  newsletter: z.object({ enabled: z.boolean().default(true), heading: text(80).default("Letters from the studio") }).prefault({}),
  marquee: z.object({ enabled: z.boolean().default(true), words: z.array(text(40)).max(16).default([]) }).prefault({}),
  copyright: text(160).default("© 2026 Vetrillai Clothing. All rights reserved."),
  paymentIcons: z.array(text(24)).max(10).default(["UPI", "Visa", "Mastercard", "RuPay"]),
  paymentNote: text(120).default("Secure payments by Razorpay (coming soon)"),
  bigWordmark: z.boolean().default(true),
  legalLinks: z.array(footerLink).max(8).default([]),
});
export type FooterSettings = z.infer<typeof footerSchema>;

export { cta };

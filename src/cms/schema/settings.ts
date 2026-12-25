import { z } from "zod";
import { id, imageSrc, isoDate, linkHref, text } from "./primitives";

export const couponSchema = z.object({
  code: z.string().regex(/^[A-Z0-9]{3,24}$/, "3–24 uppercase letters or numbers"),
  description: text(120).default(""),
  type: z.enum(["percent", "flat", "shipping"]),
  value: z.number().min(0).max(100000).default(0),
  minSubtotal: z.number().min(0).default(0),
  active: z.boolean().default(true),
  usageCount: z.number().int().min(0).default(0),
  /** 0 = no limit. */
  maxDiscount: z.number().min(0).default(0),
  usageLimit: z.number().int().min(0).default(0),
  perUserLimit: z.number().int().min(0).default(0),
  firstOrderOnly: z.boolean().default(false),
  expiresAt: z.string().default("2027-12-31"),
});

export const campaignSchema = z.object({
  id,
  name: text(80),
  kind: z.enum(["announcement", "banner", "discount", "landing", "collection"]).default("banner"),
  enabled: z.boolean().default(true),
  startsAt: isoDate.default(""),
  endsAt: isoDate.default(""),
  announcementText: text(140).default(""),
  couponCode: text(24).default(""),
  landingPage: text(80).default(""),
  collection: text(80).default(""),
  /** Banner section (anywhere on the site) that is shown only while the campaign runs. */
  sectionId: text(80).default(""),
  notes: text(400).default(""),
});
export type Campaign = z.infer<typeof campaignSchema>;

export const testimonialSchema = z.object({
  id,
  quote: text(400),
  author: text(60),
  location: text(60).default(""),
  product: text(80).default(""),
  visible: z.boolean().default(true),
});

export const faqGroupSchema = z.object({
  id,
  group: text(80),
  items: z.array(z.object({ id, q: text(200), a: text(2000) })).max(40).default([]),
});

export const POLICY_KEYS = ["privacy-policy", "terms", "shipping-policy", "returns"] as const;
export type PolicyKey = (typeof POLICY_KEYS)[number];
export const policySchema = z.object({
  key: z.enum(POLICY_KEYS),
  title: text(80),
  eyebrow: text(60).default(""),
  description: text(170).default(""),
  updated: text(40).default(""),
  /** Plain text; blank lines start a new paragraph. */
  sections: z.array(z.object({ id, heading: text(120), body: text(5000) })).max(40).default([]),
});

export const socialPostSchema = z.object({
  id,
  image: imageSrc,
  alt: text(160).default(""),
  href: linkHref.default(""),
  visible: z.boolean().default(true),
});

export const settingsSchema = z.object({
  store: z
    .object({
      name: text(80).default("Vetrillai Clothing"),
      shortName: text(40).default("Vetrillai"),
      tagline: text(80).default("Wear Your Story"),
      email: text(120).default("hello@vetrillai.in"),
      phone: text(40).default(""),
      whatsapp: linkHref.default(""),
      instagram: linkHref.default("https://www.instagram.com/vetrillai_clothing/"),
      instagramHandle: text(60).default("@vetrillai_clothing"),
      address: text(160).default("Tamil Nadu, India"),
      hours: text(80).default("Mon – Sat · 10am to 7pm IST"),
    })
    .prefault({}),
  commerce: z
    .object({
      currency: z.literal("INR").default("INR"),
      dispatchText: text(80).default("Dispatch in 10–12 days"),
      freeShippingThreshold: z.number().min(0).default(1999),
      shippingFee: z.number().min(0).default(99),
      codEnabled: z.boolean().default(true),
      codFee: z.number().min(0).default(49),
      priorityFee: z.number().min(0).default(149),
    })
    .prefault({}),
  seo: z
    .object({
      defaultTitle: text(80).default("Vetrillai Clothing — Wear Your Story"),
      titleTemplate: text(60).default("%s · Vetrillai"),
      description: text(200).default(
        "Vetrillai Clothing — handpicked kurtis, maxi dresses and co-ord sets in breathable cotton, linen and handloom. Crafted for elegance; stylish, comfortable and affordable.",
      ),
      ogImage: imageSrc.default("/assets/banners/banner-noir-kalamkari.webp"),
      keywords: text(300).default("Vetrillai, kurtis, maxi dresses, co-ord sets, three piece set, kalamkari, handloom cotton, ethnic wear"),
    })
    .prefault({}),
  payments: z
    .object({
      upi: z.boolean().default(true),
      cards: z.boolean().default(true),
      netbanking: z.boolean().default(true),
      wallets: z.boolean().default(true),
    })
    .prefault({}),
});
export type SiteSettings = z.infer<typeof settingsSchema>;

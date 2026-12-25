import { z } from "zod";
import { badgesSchema, catalogSchema } from "./catalog";
import { footerSchema, headerSchema } from "./chrome";
import { id, seo, text } from "./primitives";
import { sectionSchema, type Section } from "./sections";
import { campaignSchema, couponSchema, faqGroupSchema, policySchema, settingsSchema, socialPostSchema, testimonialSchema } from "./settings";
import { themeSchema } from "./theme";

export * from "./catalog";
export * from "./chrome";
export * from "./primitives";
export * from "./sections";
export * from "./settings";
export * from "./theme";

/** Sections that fail validation are dropped instead of breaking the page. */
const tolerantSections = z.array(z.unknown()).transform((items) =>
  items.flatMap((item) => {
    const parsed = sectionSchema.safeParse(item);
    return parsed.success ? [parsed.data as Section] : [];
  }),
);

export const RESERVED_SLUGS = ["home", "shop", "product", "collections", "cart", "checkout", "wishlist", "account", "admin", "login", "register", "faq", "preview", "api", "p"] as const;

export const pageSchema = z.object({
  id,
  slug: z.string().regex(/^[a-z0-9-]+$/, "Lowercase letters, numbers and dashes only").max(80),
  title: text(80),
  kind: z.enum(["home", "about", "contact", "standard", "campaign", "collection"]).default("standard"),
  visible: z.boolean().default(true),
  seo: seo.prefault({}),
  sections: tolerantSections.default([]),
});
export type CmsPage = Omit<z.infer<typeof pageSchema>, "sections"> & { sections: Section[] };

export const siteContentSchema = z.object({
  schemaVersion: z.literal(1).default(1),
  theme: themeSchema.prefault({}),
  header: headerSchema.prefault({}),
  footer: footerSchema.prefault({}),
  pages: z.array(pageSchema).max(100).default([]),
  catalog: catalogSchema.prefault({}),
  badges: badgesSchema.prefault({}),
  marketing: z
    .object({
      campaigns: z.array(campaignSchema).max(100).default([]),
      coupons: z.array(couponSchema).max(200).default([]),
    })
    .prefault({}),
  library: z
    .object({
      testimonials: z.array(testimonialSchema).max(100).default([]),
      social: z.array(socialPostSchema).max(60).default([]),
      faq: z.array(faqGroupSchema).max(20).default([]),
      policies: z.array(policySchema).max(10).default([]),
    })
    .prefault({}),
  settings: settingsSchema.prefault({}),
});
export type SiteContent = Omit<z.infer<typeof siteContentSchema>, "pages"> & { pages: CmsPage[] };

/** Metadata kept alongside each stored document. */
export interface DocumentMeta {
  updatedAt: string;
  updatedBy: string;
  /** Monotonic counter used for optimistic concurrency checks. */
  revision: number;
}

export interface VersionSummary {
  id: string;
  publishedAt: string;
  publishedBy: string;
  note: string;
  revision: number;
}

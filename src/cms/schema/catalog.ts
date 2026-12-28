import { z } from "zod";
import { accentHex, hexColor, id, imageSrc, isoDate, linkHref, seo, text } from "./primitives";

/** Product-specific badge shown before the automatic ones ("" = none). */
const customBadge = z.object({ text: text(30).default(""), bg: hexColor.default("#161513"), fg: hexColor.default("#f7f3ec") });

/** XS to XXL, a number, or an own name. At most 10 characters, like in orders. */
export const SIZE = /^[A-Z0-9][A-Z0-9 ./-]{0,9}$/;
const size = z.string().regex(SIZE, "A size is up to 10 capital letters or numbers");
export const CATEGORY_SLUGS = ["three-piece-sets", "co-ord-sets", "maxi-dresses", "kurtis"] as const;

export const productImage = z.object({ src: imageSrc.refine((v) => v !== "", "Image is required"), alt: text(200).default("") });

export const variant = z.object({
  id,
  size,
  color: text(60),
  sku: text(60).default(""),
  stock: z.number().int().min(0).max(100000).default(0),
});

export const productSchema = z.object({
  id,
  slug: z.string().regex(/^[a-z0-9-]+$/, "Lowercase letters, numbers and dashes only").max(120),
  name: text(120).min(2),
  subtitle: text(160).default(""),
  description: text(4000).default(""),
  category: z.string().min(1).max(60),
  collection: z.string().max(80).default(""),
  fabric: text(80).default(""),
  price: z.number().positive().max(10_000_000),
  salePrice: z.number().positive().optional(),
  images: z.array(productImage).max(20).default([]),
  sizes: z.array(size).max(120).default([]),
  colors: z.array(z.object({ name: text(60), hex: hexColor })).max(12).default([]),
  stock: z.number().int().min(0).default(0),
  stockStatus: z.enum(["in_stock", "low_stock", "out_of_stock"]).default("in_stock"),
  rating: z.number().min(0).max(5).default(0),
  reviewCount: z.number().int().min(0).default(0),
  popularity: z.number().min(0).max(100).default(50),
  isFeatured: z.boolean().default(false),
  isNewArrival: z.boolean().default(false),
  isBestseller: z.boolean().default(false),
  labels: z.array(z.enum(["trending", "limited", "exclusive"])).default([]),
  highlights: z.array(text(160)).max(12).default([]),
  care: z.array(text(160)).max(12).default([]),
  specs: z.record(z.string(), z.string()).default({}),
  createdAt: z.string().default("2026-12-15"),
  isPlaceholder: z.boolean().optional(),
  instagramUrl: linkHref.optional(),
  // CMS additions
  status: z.enum(["published", "draft"]).default("published"),
  publishAt: isoDate.default(""),
  sku: text(60).default(""),
  tags: z.array(text(40)).max(30).default([]),
  variants: z.array(variant).max(120).default([]),
  customBadge: customBadge.prefault({}),
  seo: seo.prefault({}),
});
export type CmsProduct = z.infer<typeof productSchema>;

export const categorySchema = z.object({
  slug: z.string().regex(/^[a-z0-9-]+$/).max(60),
  name: text(60),
  tagline: text(160).default(""),
  image: imageSrc.default(""),
  visible: z.boolean().default(true),
});

export const collectionSchema = z.object({
  slug: z.string().regex(/^[a-z0-9-]+$/).max(80),
  name: text(80),
  description: text(400).default(""),
  image: imageSrc.default(""),
  banner: imageSrc.default(""),
  portrait: imageSrc.default(""),
  productIds: z.array(z.string()).max(500).default([]),
  visible: z.boolean().default(true),
  layout: z.enum(["auto", "grid3", "grid4"]).default("auto"),
  seo: seo.prefault({}),
});

const badgeStyle = z.object({
  enabled: z.boolean().default(true),
  text: text(30),
  bg: accentHex,
  fg: accentHex,
});

export const badgesSchema = z.object({
  position: z.enum(["top-left", "top-right", "bottom-left"]).default("top-left"),
  maxOnCard: z.number().int().min(1).max(4).default(2),
  shape: z.enum(["square", "pill"]).default("square"),
  lowStockThreshold: z.number().int().min(1).max(50).default(10),
  /** The same for one size of a product with stock per size. */
  lowStockPerSize: z.number().int().min(1).max(50).default(3),
  autoNewDays: z.number().int().min(0).max(365).default(0),
  styles: z
    .object({
      sold_out: badgeStyle.prefault({ text: "Out of stock", bg: "#161513", fg: "#f7f3ec" }),
      sale: badgeStyle.prefault({ text: "Sale −{percent}%", bg: "#945735", fg: "#f7f3ec" }),
      limited: badgeStyle.prefault({ text: "Limited edition", bg: "#c8b595", fg: "#161513" }),
      exclusive: badgeStyle.prefault({ text: "Exclusive", bg: "#f7f3ec", fg: "#3b4426" }),
      new: badgeStyle.prefault({ text: "New arrival", bg: "#f7f3ec", fg: "#161513" }),
      trending: badgeStyle.prefault({ text: "Trending", bg: "#161513", fg: "#f7f3ec" }),
      bestseller: badgeStyle.prefault({ text: "Bestseller", bg: "#3b4426", fg: "#f7f3ec" }),
      low_stock: badgeStyle.prefault({ text: "Only {stock} left", bg: "#f7f3ec", fg: "#945735" }),
    })
    .prefault({}),
});
export type BadgeSettings = z.infer<typeof badgesSchema>;

export const catalogSchema = z.object({
  products: z.array(productSchema).max(5000).default([]),
  categories: z.array(categorySchema).max(50).default([]),
  collections: z.array(collectionSchema).max(200).default([]),
});
export type Catalog = z.infer<typeof catalogSchema>;

export { imageSrc };

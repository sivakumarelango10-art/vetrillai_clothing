import { z } from "zod";

/* Shared, security-minded primitives for CMS content.
   Every value that ends up in an href/src is validated: only site paths,
   https URLs, mailto:, tel: and in-page anchors are accepted. */

const LINK_RE = /^(\/(?![/\\])|https:\/\/|mailto:|tel:|#)/;
// The local address is where uploads live while developing with a local Supabase.
const IMG_RE = /^(\/(?![/\\])|https:\/\/|http:\/\/(127\.0\.0\.1|localhost):\d+\/)/;

export const linkHref = z
  .string()
  .trim()
  .max(2048)
  .refine((v) => v === "" || LINK_RE.test(v), "Use a site path like /shop or a full https:// link");

export const imageSrc = z
  .string()
  .trim()
  .max(2048)
  .refine((v) => v === "" || IMG_RE.test(v), "Upload an image");

export const videoSrc = z
  .string()
  .trim()
  .max(2048)
  .refine((v) => v === "" || (IMG_RE.test(v) && /\.(mp4|webm)(\?.*)?$/i.test(v)), "Use an .mp4 or .webm video file");

export const hexColor = z.string().trim().regex(/^#[0-9a-fA-F]{6}$/, "Use a 6-digit hex colour like #3b4426");
/** The first terracotta was too light for small text (4.2:1). Content saved with it gets its readable successor (5.2:1). */
export const accentHex = hexColor.transform((c) => (c.toLowerCase() === "#a4643f" ? "#945735" : c));
export const optionalHex = z.union([hexColor, z.literal("")]);

export const text = (max = 200) => z.string().max(max);

export const cta = z.object({
  label: text(60).default(""),
  href: linkHref.default(""),
});
export type Cta = z.infer<typeof cta>;

export const id = z.string().regex(/^[A-Za-z0-9_-]{1,80}$/, "Invalid id");

export const isoDate = z.union([z.literal(""), z.string().refine((v) => !Number.isNaN(Date.parse(v)), "Invalid date")]);

export const seo = z.object({
  title: text(70).default(""),
  description: text(170).default(""),
  ogImage: imageSrc.default(""),
  canonical: linkHref.default(""),
});
export type Seo = z.infer<typeof seo>;

export const newId = (prefix: string) => `${prefix}_${Math.random().toString(36).slice(2, 9)}`;

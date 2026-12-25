import type { z } from "zod";
import { RESERVED_SLUGS, SECTION_META, sectionSchema, siteContentSchema, type Section, type SiteContent } from "./schema";

/*
 * Strict validation used before anything is written. Reading stored content is
 * forgiving (one broken section can't take the shop down), but saving must never
 * silently drop an admin's work — every problem is reported with a readable path.
 */

export type ValidationResult = { ok: true; content: SiteContent } | { ok: false; issues: string[] };

const LABELS: Record<string, string> = {
  theme: "Design settings",
  header: "Header",
  footer: "Footer",
  pages: "Pages",
  catalog: "Catalogue",
  products: "Products",
  collections: "Collections",
  categories: "Categories",
  badges: "Badges",
  marketing: "Marketing",
  campaigns: "Campaigns",
  coupons: "Coupons",
  library: "Content",
  testimonials: "Testimonials",
  social: "Social gallery",
  faq: "FAQ",
  policies: "Policies",
  settings: "Settings",
  seo: "SEO",
  salePrice: "Sale price",
  desktopImage: "Desktop image",
  mobileImage: "Mobile image",
  primaryCta: "Primary button",
  secondaryCta: "Secondary button",
  href: "Link",
  announcementBar: "Announcement bar",
};

const humanise = (key: string) => LABELS[key] ?? (key.charAt(0).toUpperCase() + key.slice(1)).replace(/([a-z])([A-Z])/g, (_, a, b) => `${a} ${b.toLowerCase()}`);

/** "catalog.products.3.price" → "Catalogue › Products › Noir set › Price" */
function readablePath(root: unknown, path: PropertyKey[]) {
  const parts: string[] = [];
  let node = root;
  for (const key of path) {
    node = node && typeof node === "object" ? (node as Record<PropertyKey, unknown>)[key] : undefined;
    if (typeof key === "number") {
      const o = (node ?? {}) as Record<string, unknown>;
      const name = [o.name, o.title, o.label, o.code, o.author, o.group, o.heading].find((v) => typeof v === "string" && v);
      parts.push(name ? String(name) : `Item ${key + 1}`);
    } else parts.push(humanise(String(key)));
  }
  return parts.join(" › ");
}

const issuesOf = (error: z.ZodError, root: unknown, prefix = "") => error.issues.map((i) => `${prefix}${readablePath(root, i.path) || "Content"}: ${i.message}`);

function duplicates(values: string[]) {
  const seen = new Set<string>();
  const dup = new Set<string>();
  for (const v of values) {
    if (seen.has(v)) dup.add(v);
    seen.add(v);
  }
  return [...dup];
}

const BUILT_IN_KINDS = new Set(["home", "about", "contact"]);

export function sectionLabel(s: Pick<Section, "name" | "type">) {
  return s.name || SECTION_META[s.type]?.label || s.type;
}

export function validateContent(raw: unknown): ValidationResult {
  const parsed = siteContentSchema.safeParse(raw);
  const issues = parsed.success ? [] : issuesOf(parsed.error, raw);

  // The page schema drops invalid sections, so check them one by one.
  const rawPages = (raw as { pages?: unknown } | null)?.pages;
  for (const page of Array.isArray(rawPages) ? rawPages : []) {
    const sections = (page as { sections?: unknown }).sections;
    const pageName = String((page as { title?: unknown }).title || "Page");
    for (const s of Array.isArray(sections) ? sections : []) {
      const res = sectionSchema.safeParse(s);
      if (!res.success) {
        const type = (s as Section | null)?.type;
        issues.push(...issuesOf(res.error, s, `${pageName} › ${type && SECTION_META[type] ? sectionLabel(s as Section) : "Unknown section"} › `));
      }
    }
  }
  if (!parsed.success) return { ok: false, issues };

  const c = parsed.data as SiteContent;
  const dup = (list: string[], label: string) => duplicates(list).forEach((v) => issues.push(`${label} “${v}” is used more than once.`));
  dup(c.pages.map((p) => p.slug), "Page address");
  dup(c.pages.flatMap((p) => p.sections.map((s) => s.id)), "Section id");
  dup(c.catalog.products.map((p) => p.id), "Product id");
  dup(c.catalog.products.map((p) => p.slug), "Product address");
  dup(c.catalog.collections.map((x) => x.slug), "Collection address");
  dup(c.catalog.categories.map((x) => x.slug), "Category address");
  dup(c.marketing.coupons.map((x) => x.code), "Coupon code");
  dup(c.library.policies.map((x) => x.key), "Policy");

  for (const kind of BUILT_IN_KINDS) if (!c.pages.some((p) => p.kind === kind && p.slug === kind)) issues.push(`The ${kind} page can't be removed or renamed.`);
  for (const p of c.pages) {
    if (!BUILT_IN_KINDS.has(p.kind) && (RESERVED_SLUGS as readonly string[]).concat([...BUILT_IN_KINDS]).includes(p.slug)) issues.push(`Pages › ${p.title}: “${p.slug}” is reserved. Choose another address.`);
  }
  for (const p of c.catalog.products) {
    if (p.salePrice !== undefined && p.salePrice >= p.price) issues.push(`Products › ${p.name}: the sale price must be lower than the price.`);
    if (p.status === "published" && !p.images.length) issues.push(`Products › ${p.name}: add at least one image before publishing it.`);
    if (p.status === "published" && !p.sizes.length) issues.push(`Products › ${p.name}: choose at least one size before publishing it.`);
    if (p.category && !c.catalog.categories.some((x) => x.slug === p.category)) issues.push(`Products › ${p.name}: its category no longer exists.`);
    dup(p.variants.map((v) => `${v.size} / ${v.color}`), `Products › ${p.name}: variant`);
  }
  for (const x of c.marketing.campaigns) if (x.startsAt && x.endsAt && Date.parse(x.endsAt) <= Date.parse(x.startsAt)) issues.push(`Campaigns › ${x.name}: the end must be after the start.`);
  for (const x of c.marketing.coupons) if (x.type === "percent" && (x.value <= 0 || x.value > 100)) issues.push(`Coupons › ${x.code}: a percentage must be between 1 and 100.`);

  return issues.length ? { ok: false, issues } : { ok: true, content: c };
}

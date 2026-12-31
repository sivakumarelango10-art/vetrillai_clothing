import { z } from "zod";
import type { Field } from "../fields";
import { cta, id, imageSrc, isoDate, linkHref, newId, optionalHex, text, videoSrc } from "./primitives";
import { FONT_KEYS, FONT_LABELS } from "./theme";

/* ------------------------------------------------------------------
   Common section envelope: identity, visibility and styling.
------------------------------------------------------------------- */

export const sectionStyle = z.object({
  background: optionalHex.default(""),
  backgroundImage: imageSrc.default(""),
  overlay: z.number().min(0).max(90).default(0),
  tone: z.enum(["auto", "light", "dark"]).default("auto"),
  paddingDesktop: z.enum(["none", "sm", "md", "lg", "xl"]).default("md"),
  paddingMobile: z.enum(["none", "sm", "md", "lg"]).default("md"),
  /** Typography + height overrides for this section only ("" / 100 / auto = follow Design settings). */
  headingFont: z.union([z.enum(FONT_KEYS), z.literal("")]).default(""),
  headingSizeDesktop: z.number().min(60).max(150).default(100),
  headingSizeMobile: z.number().min(60).max(150).default(100),
  minHeightDesktop: z.enum(["auto", "50", "75", "100"]).default("auto"),
  minHeightMobile: z.enum(["auto", "50", "75", "100"]).default("auto"),
});
export type SectionStyle = z.infer<typeof sectionStyle>;

const align = z.enum(["left", "center", "right"]);
const heading = { eyebrow: text(80).default(""), heading: text(140).default(""), headingAccent: text(100).default("") };

const productSource = z.enum(["new", "bestsellers", "trending", "featured", "sale", "manual", "collection", "category"]);

/* ------------------------------------------------------------------
   Section settings schemas
------------------------------------------------------------------- */

const slide = z.object({
  id,
  desktopImage: imageSrc.default(""),
  mobileImage: imageSrc.default(""),
  alt: text(160).default(""),
  label: text(60).default(""),
  href: linkHref.default(""),
});

export const SECTION_SETTINGS = {
  hero: z.object({
    layout: z.enum(["editorial", "fullBleed", "centered"]).default("editorial"),
    slides: z.array(slide).max(8).default([]),
    autoplaySeconds: z.number().min(0).max(20).default(5),
    ...heading,
    description: text(400).default(""),
    primaryCta: cta.prefault({}),
    secondaryCta: cta.prefault({}),
    textColor: optionalHex.default(""),
    alignDesktop: align.default("left"),
    alignMobile: align.default("left"),
    heightDesktop: z.enum(["auto", "60", "75", "90", "100"]).default("100"),
    heightMobile: z.enum(["auto", "60", "75", "90", "100"]).default("auto"),
    imagePosition: z.enum(["center", "top", "bottom", "left", "right"]).default("center"),
    overlayColor: optionalHex.default("#161513"),
    overlayOpacity: z.number().min(0).max(90).default(30),
    headingSizeDesktop: z.enum(["md", "lg", "xl"]).default("xl"),
    headingSizeMobile: z.enum(["md", "lg", "xl"]).default("xl"),
    showSeal: z.boolean().default(true),
    sealText: text(60).default("Crafted for elegance • Wear your story • "),
    stats: z.array(z.object({ id, value: text(20), label: text(60), followers: z.boolean().optional() })).max(4).default([]),
    animation: z.enum(["reveal", "fade", "none"]).default("reveal"),
  }),
  marquee: z.object({
    items: z.array(text(60)).max(16).default(["Fully lined", "Sizes XS – XXL", "Pockets, always"]),
    speedSeconds: z.number().min(10).max(120).default(36),
  }),
  featuredCollections: z.object({
    ...heading,
    description: text(300).default(""),
    collections: z.array(z.string()).max(12).default([]),
    layout: z.enum(["scroll", "grid"]).default("scroll"),
  }),
  products: z.object({
    ...heading,
    source: productSource.default("new"),
    productIds: z.array(z.string()).max(48).default([]),
    collection: z.string().max(80).default(""),
    category: z.string().max(60).default(""),
    limit: z.number().int().min(1).max(24).default(8),
    layout: z.enum(["carousel", "grid"]).default("carousel"),
    columnsDesktop: z.union([z.literal(3), z.literal(4)]).default(4),
    columnsMobile: z.union([z.literal(1), z.literal(2)]).default(2),
    alignHeading: z.enum(["left", "center"]).default("left"),
    link: cta.prefault({}),
  }),
  categories: z.object({
    ...heading,
    description: text(300).default(""),
    categories: z.array(z.string()).max(12).default([]),
    columnsDesktop: z.union([z.literal(2), z.literal(3), z.literal(4)]).default(4),
    stagger: z.boolean().default(true),
  }),
  promoBanner: z.object({
    desktopImage: imageSrc.default(""),
    mobileImage: imageSrc.default(""),
    alt: text(160).default(""),
    ...heading,
    description: text(300).default(""),
    primaryCta: cta.prefault({}),
    secondaryCta: cta.prefault({}),
    overlayOpacity: z.number().min(0).max(90).default(55),
    align: align.default("left"),
    heightDesktop: z.enum(["60", "75", "90"]).default("90"),
    heightMobile: z.enum(["60", "75", "90"]).default("90"),
    parallax: z.boolean().default(true),
    imagePosition: z.enum(["center", "top", "bottom"]).default("center"),
  }),
  promoGrid: z.object({
    items: z
      .array(z.object({ id, eyebrow: text(40).default("Collection"), title: text(60), copy: text(160).default(""), image: imageSrc.default(""), href: linkHref.default(""), background: optionalHex.default("") }))
      .max(4)
      .default([]),
  }),
  editorial: z.object({
    ...heading,
    body: text(1200).default(""),
    quote: text(300).default(""),
    mainImage: imageSrc.default(""),
    detailImage: imageSrc.default(""),
    imageSide: z.enum(["left", "right"]).default("left"),
    primaryCta: cta.prefault({}),
    secondaryCta: cta.prefault({}),
  }),
  brandStory: z.object({
    ...heading,
    body: text(1200).default(""),
    cta: cta.prefault({}),
    watermark: z.boolean().default(true),
    stats: z
      .array(z.object({ id, value: z.number().min(0).max(1_000_000_000), suffix: text(12).default(""), label: text(80), compact: z.boolean().default(false), followers: z.boolean().optional() }))
      .max(4)
      .default([]),
  }),
  imageText: z.object({
    image: imageSrc.default(""),
    alt: text(160).default(""),
    ...heading,
    body: text(1500).default(""),
    cta: cta.prefault({}),
    imageSide: z.enum(["left", "right"]).default("left"),
    imageRatio: z.enum(["3/4", "4/5", "1/1", "16/9"]).default("4/5"),
    stackOnMobile: z.enum(["imageFirst", "textFirst"]).default("imageFirst"),
  }),
  videoBanner: z.object({
    video: videoSrc.default(""),
    poster: imageSrc.default(""),
    ...heading,
    description: text(300).default(""),
    cta: cta.prefault({}),
    overlayOpacity: z.number().min(0).max(90).default(40),
    height: z.enum(["60", "75", "90"]).default("75"),
    align: align.default("center"),
  }),
  testimonials: z.object({
    ...heading,
    description: text(300).default(""),
    autoplaySeconds: z.number().min(0).max(20).default(6),
  }),
  instagram: z.object({
    ...heading,
    buttonLabel: text(40).default("Follow on Instagram"),
    columnsDesktop: z.union([z.literal(4), z.literal(6), z.literal(8)]).default(8),
  }),
  newsletter: z.object({
    ...heading,
    description: text(300).default(""),
    showEmblem: z.boolean().default(true),
  }),
  countdown: z.object({
    ...heading,
    description: text(300).default(""),
    endsAt: isoDate.default(""),
    expiredText: text(120).default("This offer has ended."),
    cta: cta.prefault({}),
  }),
  richText: z.object({
    ...heading,
    body: text(6000).default(""),
    align: z.enum(["left", "center"]).default("left"),
    width: z.enum(["narrow", "medium", "wide"]).default("medium"),
  }),
  pageHeader: z.object({
    ...heading,
    intro: text(600).default(""),
    align: z.enum(["left", "center"]).default("left"),
  }),
  features: z.object({
    ...heading,
    items: z.array(z.object({ id, title: text(80), body: text(300).default("") })).max(8).default([]),
    stats: z.array(z.object({ id, value: z.number().min(0), suffix: text(12).default(""), label: text(80), compact: z.boolean().default(false), followers: z.boolean().optional() })).max(4).default([]),
  }),
  contact: z.object({
    ...heading,
    intro: text(400).default(""),
    showForm: z.boolean().default(true),
    channels: z
      .array(z.object({ id, kind: z.enum(["instagram", "whatsapp", "email", "phone", "address", "hours"]), label: text(40), value: text(120), href: linkHref.default("") }))
      .max(8)
      .default([]),
  }),
} as const;

export type SectionType = keyof typeof SECTION_SETTINGS;
export const SECTION_TYPES = Object.keys(SECTION_SETTINGS) as SectionType[];

const base = {
  id,
  name: text(60).default(""),
  visible: z.boolean().default(true),
  hideOnMobile: z.boolean().default(false),
  hideOnDesktop: z.boolean().default(false),
  /** Optional schedule: visitors only see the section inside this window. */
  startsAt: isoDate.default(""),
  endsAt: isoDate.default(""),
  style: sectionStyle.prefault({}),
};

const sectionVariants = SECTION_TYPES.map((t) => z.object({ ...base, type: z.literal(t), settings: (SECTION_SETTINGS[t] as unknown as z.ZodObject<z.ZodRawShape>).prefault({}) }));
export const sectionSchema = z.discriminatedUnion("type", sectionVariants as unknown as [typeof sectionVariants[number], ...typeof sectionVariants[number][]]);

export type SectionSettingsMap = { [K in SectionType]: z.infer<(typeof SECTION_SETTINGS)[K]> };
export type Section<K extends SectionType = SectionType> = K extends SectionType
  ? { id: string; name: string; visible: boolean; hideOnMobile: boolean; hideOnDesktop: boolean; startsAt: string; endsAt: string; style: SectionStyle; type: K; settings: SectionSettingsMap[K] }
  : never;

export function createSection<K extends SectionType>(type: K, settings?: Partial<SectionSettingsMap[K]>): Section<K> {
  return {
    id: newId("sec"),
    name: "",
    visible: true,
    hideOnMobile: false,
    hideOnDesktop: false,
    startsAt: "",
    endsAt: "",
    style: sectionStyle.parse({}),
    type,
    settings: { ...(SECTION_SETTINGS[type].parse({}) as SectionSettingsMap[K]), ...(settings ?? {}) },
  } as Section<K>;
}

/* ------------------------------------------------------------------
   Editor metadata: labels, descriptions and fields per section type.
------------------------------------------------------------------- */

const headingFields = (accent = true): Field[] => [
  { kind: "text", key: "eyebrow", label: "Eyebrow (small label above the heading)" },
  { kind: "text", key: "heading", label: "Heading" },
  ...(accent ? [{ kind: "text", key: "headingAccent", label: "Heading accent (italic, highlighted)" } as Field] : []),
];

const alignOptions = [
  { value: "left", label: "Left" },
  { value: "center", label: "Center" },
  { value: "right", label: "Right" },
];
const heightOptions = [
  { value: "auto", label: "Auto" },
  { value: "60", label: "60% screen" },
  { value: "75", label: "75% screen" },
  { value: "90", label: "90% screen" },
  { value: "100", label: "Full screen" },
];
const sourceOptions = [
  { value: "new", label: "New arrivals" },
  { value: "bestsellers", label: "Best sellers" },
  { value: "trending", label: "Trending" },
  { value: "featured", label: "Featured" },
  { value: "sale", label: "On sale" },
  { value: "collection", label: "From a collection" },
  { value: "category", label: "From a category" },
  { value: "manual", label: "Hand-picked products" },
];

export type SectionCategory = "Hero & banners" | "Products & collections" | "Story & content" | "Social & engagement";

/** Sections managed on the Promotional banners screen. */
export const BANNER_TYPES: readonly string[] = ["promoBanner", "promoGrid", "countdown", "videoBanner"];

export const SECTION_META: Record<SectionType, { label: string; description: string; category: SectionCategory; icon: string; edgeToEdge?: boolean; fields: Field[] }> = {
  hero: {
    label: "Hero banner",
    description: "Large opening image slideshow with headline and buttons.",
    category: "Hero & banners",
    icon: "Image",
    edgeToEdge: true,
    fields: [
      {
        kind: "list",
        key: "slides",
        label: "Slides",
        itemLabel: "Slide",
        titleKey: "label",
        max: 8,
        create: () => ({ id: newId("slide"), desktopImage: "", mobileImage: "", alt: "", label: "", href: "" }),
        fields: [
          { kind: "image", key: "desktopImage", label: "Desktop image", aspect: "3/4" },
          { kind: "image", key: "mobileImage", label: "Mobile image (optional)", help: "Leave empty to reuse the desktop image on phones.", aspect: "3/4" },
          { kind: "text", key: "alt", label: "Image description (for accessibility)" },
          { kind: "text", key: "label", label: "Caption" },
          { kind: "url", key: "href", label: "Caption link" },
        ],
      },
      { kind: "range", key: "autoplaySeconds", label: "Autoplay", min: 0, max: 20, unit: "s", help: "0 turns autoplay off." },
      { kind: "group", label: "Text", fields: [...headingFields(), { kind: "textarea", key: "description", label: "Description" }, { kind: "cta", key: "primaryCta", label: "Primary button" }, { kind: "cta", key: "secondaryCta", label: "Secondary button" }] },
      {
        kind: "group",
        label: "Layout",
        fields: [
          { kind: "segmented", key: "layout", label: "Layout", options: [{ value: "editorial", label: "Editorial split" }, { value: "fullBleed", label: "Full-bleed image" }, { value: "centered", label: "Centered" }] },
          { kind: "segmented", key: "alignDesktop", label: "Text alignment · desktop", options: alignOptions },
          { kind: "segmented", key: "alignMobile", label: "Text alignment · mobile", options: alignOptions },
          { kind: "select", key: "heightDesktop", label: "Height · desktop", options: heightOptions },
          { kind: "select", key: "heightMobile", label: "Height · mobile", options: heightOptions },
          { kind: "segmented", key: "headingSizeDesktop", label: "Heading size · desktop", options: [{ value: "md", label: "M" }, { value: "lg", label: "L" }, { value: "xl", label: "XL" }] },
          { kind: "segmented", key: "headingSizeMobile", label: "Heading size · mobile", options: [{ value: "md", label: "M" }, { value: "lg", label: "L" }, { value: "xl", label: "XL" }] },
          { kind: "select", key: "imagePosition", label: "Image focus", options: [{ value: "center", label: "Center" }, { value: "top", label: "Top" }, { value: "bottom", label: "Bottom" }, { value: "left", label: "Left" }, { value: "right", label: "Right" }] },
        ],
      },
      {
        kind: "group",
        label: "Colour & effects",
        fields: [
          { kind: "color", key: "textColor", label: "Text colour", allowEmpty: true },
          { kind: "color", key: "overlayColor", label: "Image overlay colour", allowEmpty: true },
          { kind: "range", key: "overlayOpacity", label: "Overlay opacity", min: 0, max: 90, unit: "%" },
          { kind: "select", key: "animation", label: "Animation", options: [{ value: "reveal", label: "Reveal" }, { value: "fade", label: "Fade" }, { value: "none", label: "None" }] },
          { kind: "toggle", key: "showSeal", label: "Show rotating brand seal" },
          { kind: "text", key: "sealText", label: "Seal text" },
        ],
      },
      {
        kind: "list",
        key: "stats",
        label: "Highlights under the buttons",
        itemLabel: "Highlight",
        titleKey: "value",
        max: 4,
        create: () => ({ id: newId("stat"), value: "", label: "" }),
        fields: [
          { kind: "text", key: "value", label: "Value" },
          { kind: "text", key: "label", label: "Label" },
          { kind: "toggle", key: "followers", label: "Show the Instagram follower count instead", help: "Updated by itself. Settings › Store information shows the latest number." },
        ],
      },
    ],
  },
  marquee: {
    label: "Scrolling ticker",
    description: "A slow ribbon of short brand messages.",
    category: "Hero & banners",
    icon: "MoveHorizontal",
    edgeToEdge: true,
    fields: [
      { kind: "stringList", key: "items", label: "Messages", itemLabel: "Message", max: 16 },
      { kind: "range", key: "speedSeconds", label: "Loop duration (slower = higher)", min: 10, max: 120, unit: "s" },
    ],
  },
  featuredCollections: {
    label: "Featured collections",
    description: "Showcase collections as a scrolling gallery or grid.",
    category: "Products & collections",
    icon: "LayoutGrid",
    fields: [
      ...headingFields(false),
      { kind: "textarea", key: "description", label: "Description" },
      { kind: "collections", key: "collections", label: "Collections (empty = all visible)" },
      { kind: "segmented", key: "layout", label: "Desktop layout", options: [{ value: "scroll", label: "Pinned horizontal scroll" }, { value: "grid", label: "Grid" }] },
    ],
  },
  products: {
    label: "Product showcase",
    description: "New arrivals, best sellers, trending or hand-picked products.",
    category: "Products & collections",
    icon: "ShoppingBag",
    fields: [
      ...headingFields(),
      { kind: "select", key: "source", label: "Products to show", options: sourceOptions },
      { kind: "products", key: "productIds", label: "Hand-picked products", when: (v) => v.source === "manual" },
      { kind: "collections", key: "collection", label: "Collection", when: (v) => v.source === "collection" },
      { kind: "categories", key: "category", label: "Category", when: (v) => v.source === "category" },
      { kind: "range", key: "limit", label: "Number of products", min: 1, max: 24 },
      { kind: "segmented", key: "layout", label: "Layout", options: [{ value: "carousel", label: "Carousel" }, { value: "grid", label: "Grid" }] },
      { kind: "segmented", key: "columnsDesktop", label: "Columns · desktop", options: [{ value: 3, label: "3" }, { value: 4, label: "4" }] },
      { kind: "segmented", key: "columnsMobile", label: "Columns · mobile", options: [{ value: 1, label: "1" }, { value: 2, label: "2" }] },
      { kind: "segmented", key: "alignHeading", label: "Heading alignment", options: [{ value: "left", label: "Left" }, { value: "center", label: "Center" }] },
      { kind: "cta", key: "link", label: "“View all” link" },
    ],
  },
  categories: {
    label: "Category showcase",
    description: "Image cards linking to each category.",
    category: "Products & collections",
    icon: "Shapes",
    fields: [
      ...headingFields(),
      { kind: "textarea", key: "description", label: "Description" },
      { kind: "categories", key: "categories", label: "Categories (empty = all visible)" },
      { kind: "segmented", key: "columnsDesktop", label: "Columns · desktop", options: [{ value: 2, label: "2" }, { value: 3, label: "3" }, { value: 4, label: "4" }] },
      { kind: "toggle", key: "stagger", label: "Staggered editorial offset" },
    ],
  },
  promoBanner: {
    label: "Promotional banner",
    description: "Full-width campaign image with headline and buttons.",
    category: "Hero & banners",
    icon: "Megaphone",
    edgeToEdge: true,
    fields: [
      { kind: "image", key: "desktopImage", label: "Desktop image", aspect: "16/9" },
      { kind: "image", key: "mobileImage", label: "Mobile image", aspect: "3/4" },
      { kind: "text", key: "alt", label: "Image description" },
      ...headingFields(false),
      { kind: "textarea", key: "description", label: "Description" },
      { kind: "cta", key: "primaryCta", label: "Primary button" },
      { kind: "cta", key: "secondaryCta", label: "Secondary button" },
      { kind: "range", key: "overlayOpacity", label: "Overlay darkness", min: 0, max: 90, unit: "%" },
      { kind: "segmented", key: "align", label: "Text alignment", options: alignOptions },
      { kind: "select", key: "heightDesktop", label: "Height · desktop", options: heightOptions.filter((o) => ["60", "75", "90"].includes(String(o.value))) },
      { kind: "select", key: "heightMobile", label: "Height · mobile", options: heightOptions.filter((o) => ["60", "75", "90"].includes(String(o.value))) },
      { kind: "select", key: "imagePosition", label: "Image focus", options: [{ value: "center", label: "Center" }, { value: "top", label: "Top" }, { value: "bottom", label: "Bottom" }] },
      { kind: "toggle", key: "parallax", label: "Parallax scroll effect" },
    ],
  },
  promoGrid: {
    label: "Promo tiles",
    description: "Two to four promotional tiles side by side.",
    category: "Hero & banners",
    icon: "Columns2",
    fields: [
      {
        kind: "list",
        key: "items",
        label: "Tiles",
        itemLabel: "Tile",
        titleKey: "title",
        max: 4,
        create: () => ({ id: newId("tile"), eyebrow: "Collection", title: "New tile", copy: "", image: "", href: "/shop", background: "" }),
        fields: [
          { kind: "text", key: "eyebrow", label: "Eyebrow" },
          { kind: "text", key: "title", label: "Title" },
          { kind: "textarea", key: "copy", label: "Text" },
          { kind: "image", key: "image", label: "Image", aspect: "3/4" },
          { kind: "url", key: "href", label: "Link" },
          { kind: "color", key: "background", label: "Tile background", allowEmpty: true },
        ],
      },
    ],
  },
  editorial: {
    label: "Editorial story",
    description: "Layered images with a headline, story and quote.",
    category: "Story & content",
    icon: "BookOpen",
    fields: [
      ...headingFields(),
      { kind: "textarea", key: "body", label: "Story", rows: 5 },
      { kind: "textarea", key: "quote", label: "Pull quote" },
      { kind: "image", key: "mainImage", label: "Main image", aspect: "3/4" },
      { kind: "image", key: "detailImage", label: "Detail image", aspect: "1/1" },
      { kind: "segmented", key: "imageSide", label: "Images on", options: [{ value: "left", label: "Left" }, { value: "right", label: "Right" }] },
      { kind: "cta", key: "primaryCta", label: "Primary button" },
      { kind: "cta", key: "secondaryCta", label: "Text link" },
    ],
  },
  brandStory: {
    label: "Brand story",
    description: "Statement section with animated statistics.",
    category: "Story & content",
    icon: "Leaf",
    fields: [
      ...headingFields(),
      { kind: "textarea", key: "body", label: "Story", rows: 5 },
      { kind: "cta", key: "cta", label: "Button" },
      { kind: "toggle", key: "watermark", label: "Show emblem watermark" },
      {
        kind: "list",
        key: "stats",
        label: "Statistics",
        itemLabel: "Statistic",
        titleKey: "label",
        max: 4,
        create: () => ({ id: newId("stat"), value: 100, suffix: "", label: "New statistic", compact: false }),
        fields: [
          { kind: "number", key: "value", label: "Number" },
          { kind: "text", key: "suffix", label: "Suffix (e.g. +, %, days)" },
          { kind: "text", key: "label", label: "Label" },
          { kind: "toggle", key: "compact", label: "Show as 14.8k style" },
          { kind: "toggle", key: "followers", label: "Show the Instagram follower count instead", help: "Updated by itself. Settings › Store information shows the latest number." },
        ],
      },
    ],
  },
  imageText: {
    label: "Image with text",
    description: "A photograph beside a heading, paragraph and button.",
    category: "Story & content",
    icon: "PanelLeft",
    fields: [
      { kind: "image", key: "image", label: "Image", aspect: "4/5" },
      { kind: "text", key: "alt", label: "Image description" },
      ...headingFields(),
      { kind: "textarea", key: "body", label: "Text", rows: 5 },
      { kind: "cta", key: "cta", label: "Button" },
      { kind: "segmented", key: "imageSide", label: "Image on", options: [{ value: "left", label: "Left" }, { value: "right", label: "Right" }] },
      { kind: "select", key: "imageRatio", label: "Image shape", options: [{ value: "3/4", label: "Portrait 3:4" }, { value: "4/5", label: "Portrait 4:5" }, { value: "1/1", label: "Square" }, { value: "16/9", label: "Landscape 16:9" }] },
      { kind: "segmented", key: "stackOnMobile", label: "On mobile show first", options: [{ value: "imageFirst", label: "Image" }, { value: "textFirst", label: "Text" }] },
    ],
  },
  videoBanner: {
    label: "Video banner",
    description: "Muted looping video with an overlay headline.",
    category: "Hero & banners",
    icon: "Clapperboard",
    edgeToEdge: true,
    fields: [
      { kind: "video", key: "video", label: "Video (.mp4 or .webm)" },
      { kind: "image", key: "poster", label: "Poster image (shown while loading)", aspect: "16/9" },
      ...headingFields(false),
      { kind: "textarea", key: "description", label: "Description" },
      { kind: "cta", key: "cta", label: "Button" },
      { kind: "range", key: "overlayOpacity", label: "Overlay darkness", min: 0, max: 90, unit: "%" },
      { kind: "select", key: "height", label: "Height", options: heightOptions.filter((o) => ["60", "75", "90"].includes(String(o.value))) },
      { kind: "segmented", key: "align", label: "Text alignment", options: alignOptions },
    ],
  },
  testimonials: {
    label: "Testimonials",
    description: "Rotating customer quotes from Content › Testimonials.",
    category: "Social & engagement",
    icon: "Quote",
    fields: [...headingFields(), { kind: "textarea", key: "description", label: "Description" }, { kind: "range", key: "autoplaySeconds", label: "Rotate every", min: 0, max: 20, unit: "s" }],
  },
  instagram: {
    label: "Instagram gallery",
    description: "Photo grid from Content › Social gallery.",
    category: "Social & engagement",
    icon: "Instagram",
    fields: [
      ...headingFields(false),
      { kind: "text", key: "buttonLabel", label: "Button label" },
      { kind: "segmented", key: "columnsDesktop", label: "Columns · desktop", options: [{ value: 4, label: "4" }, { value: 6, label: "6" }, { value: 8, label: "8" }] },
    ],
  },
  newsletter: {
    label: "Newsletter sign-up",
    description: "Email capture with a short invitation.",
    category: "Social & engagement",
    icon: "Mail",
    fields: [...headingFields(false), { kind: "textarea", key: "description", label: "Description" }, { kind: "toggle", key: "showEmblem", label: "Show emblem watermark" }],
  },
  countdown: {
    label: "Promotional countdown",
    description: "Live countdown to the end of a sale or drop.",
    category: "Social & engagement",
    icon: "Timer",
    fields: [
      ...headingFields(false),
      { kind: "textarea", key: "description", label: "Description" },
      { kind: "datetime", key: "endsAt", label: "Ends at" },
      { kind: "text", key: "expiredText", label: "Message after it ends" },
      { kind: "cta", key: "cta", label: "Button" },
    ],
  },
  richText: {
    label: "Text block",
    description: "Heading and paragraphs. Blank lines start a new paragraph.",
    category: "Story & content",
    icon: "Type",
    fields: [
      ...headingFields(),
      { kind: "textarea", key: "body", label: "Text", rows: 8, help: "Plain text only — leave a blank line between paragraphs." },
      { kind: "segmented", key: "align", label: "Alignment", options: [{ value: "left", label: "Left" }, { value: "center", label: "Center" }] },
      { kind: "segmented", key: "width", label: "Width", options: [{ value: "narrow", label: "Narrow" }, { value: "medium", label: "Medium" }, { value: "wide", label: "Wide" }] },
    ],
  },
  pageHeader: {
    label: "Page header",
    description: "Page title with eyebrow and introduction.",
    category: "Story & content",
    icon: "Heading",
    fields: [...headingFields(), { kind: "textarea", key: "intro", label: "Introduction" }, { kind: "segmented", key: "align", label: "Alignment", options: [{ value: "left", label: "Left" }, { value: "center", label: "Center" }] }],
  },
  features: {
    label: "Values & numbers",
    description: "Numbered value cards with optional statistics.",
    category: "Story & content",
    icon: "ListChecks",
    fields: [
      ...headingFields(),
      {
        kind: "list",
        key: "items",
        label: "Values",
        itemLabel: "Value",
        titleKey: "title",
        max: 8,
        create: () => ({ id: newId("val"), title: "New value", body: "" }),
        fields: [
          { kind: "text", key: "title", label: "Title" },
          { kind: "textarea", key: "body", label: "Text" },
        ],
      },
      {
        kind: "list",
        key: "stats",
        label: "Statistics",
        itemLabel: "Statistic",
        titleKey: "label",
        max: 4,
        create: () => ({ id: newId("stat"), value: 10, suffix: "", label: "New statistic", compact: false }),
        fields: [
          { kind: "number", key: "value", label: "Number" },
          { kind: "text", key: "suffix", label: "Suffix" },
          { kind: "text", key: "label", label: "Label" },
          { kind: "toggle", key: "compact", label: "Show as 14.8k style" },
          { kind: "toggle", key: "followers", label: "Show the Instagram follower count instead", help: "Updated by itself. Settings › Store information shows the latest number." },
        ],
      },
    ],
  },
  contact: {
    label: "Contact details",
    description: "Contact channels with a button that opens WhatsApp.",
    category: "Social & engagement",
    icon: "MessageCircle",
    fields: [
      ...headingFields(false),
      { kind: "textarea", key: "intro", label: "Introduction" },
      { kind: "toggle", key: "showForm", label: "Show the WhatsApp button" },
      {
        kind: "list",
        key: "channels",
        label: "Contact channels",
        itemLabel: "Channel",
        titleKey: "label",
        max: 8,
        create: () => ({ id: newId("ch"), kind: "email", label: "Email", value: "", href: "" }),
        fields: [
          { kind: "select", key: "kind", label: "Type", options: ["instagram", "whatsapp", "email", "phone", "address", "hours"].map((v) => ({ value: v, label: v[0].toUpperCase() + v.slice(1) })) },
          { kind: "text", key: "label", label: "Label" },
          { kind: "text", key: "value", label: "Shown text" },
          { kind: "url", key: "href", label: "Link (optional)" },
        ],
      },
    ],
  },
};

const MIN_HEIGHTS = [
  { value: "auto", label: "Auto" },
  { value: "50", label: "50%" },
  { value: "75", label: "75%" },
  { value: "100", label: "Full" },
];

export const STYLE_FIELDS: Field[] = [
  { kind: "color", key: "background", label: "Background colour", allowEmpty: true },
  { kind: "image", key: "backgroundImage", label: "Background image", aspect: "16/9" },
  { kind: "range", key: "overlay", label: "Background image overlay", min: 0, max: 90, unit: "%" },
  { kind: "segmented", key: "tone", label: "Text colour", options: [{ value: "auto", label: "Auto" }, { value: "light", label: "Dark text" }, { value: "dark", label: "Light text" }] },
  { kind: "segmented", key: "paddingDesktop", label: "Spacing · desktop", options: [{ value: "none", label: "0" }, { value: "sm", label: "S" }, { value: "md", label: "M" }, { value: "lg", label: "L" }, { value: "xl", label: "XL" }] },
  { kind: "segmented", key: "paddingMobile", label: "Spacing · mobile", options: [{ value: "none", label: "0" }, { value: "sm", label: "S" }, { value: "md", label: "M" }, { value: "lg", label: "L" }] },
  { kind: "select", key: "headingFont", label: "Heading font", options: [{ value: "", label: "Theme default" }, ...FONT_KEYS.map((k) => ({ value: k, label: FONT_LABELS[k].label }))] },
  { kind: "range", key: "headingSizeDesktop", label: "Heading size · desktop", min: 60, max: 150, step: 5, unit: "%" },
  { kind: "range", key: "headingSizeMobile", label: "Heading size · mobile", min: 60, max: 150, step: 5, unit: "%" },
  { kind: "segmented", key: "minHeightDesktop", label: "Minimum height · desktop", options: MIN_HEIGHTS },
  { kind: "segmented", key: "minHeightMobile", label: "Minimum height · mobile", options: MIN_HEIGHTS },
];

/** Sections that draw their own full-width image use only these shared style options. */
const EDGE_STYLE_KEYS = ["headingFont", "headingSizeDesktop", "headingSizeMobile"];
const EDGE_TYPES: SectionType[] = ["promoBanner", "videoBanner"];
/** Style controls that actually affect a given section type (no dead switches in the editor). */
export function styleFieldsFor(type: SectionType): Field[] {
  const keep = (keys: string[]) => STYLE_FIELDS.filter((f) => f.kind !== "group" && keys.includes(f.key));
  if (EDGE_TYPES.includes(type)) return keep(EDGE_STYLE_KEYS);
  if (type === "hero") return keep(["background", ...EDGE_STYLE_KEYS]);
  if (type === "marquee") return keep(["background"]);
  if (type === "featuredCollections") return keep(["background", ...EDGE_STYLE_KEYS]);
  return STYLE_FIELDS;
}

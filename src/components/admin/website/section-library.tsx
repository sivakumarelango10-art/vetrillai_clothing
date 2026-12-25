"use client";

import { BookOpen, Camera, Clapperboard, Columns2, Heading, Image as ImageIcon, LayoutGrid, Leaf, ListChecks, Mail, Megaphone, MessageCircle, MoveHorizontal, PanelLeft, Quote, Shapes, ShoppingBag, Timer, Type, type LucideIcon } from "lucide-react";
import { useState } from "react";
import { Dialog, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { SECTION_META, SECTION_TYPES, createSection, type Section, type SectionCategory, type SectionType } from "@/cms/schema";
import { cn } from "@/lib/utils";
import { AdminDialogContent, SearchInput } from "../cms/ui";

const ICONS: Record<SectionType, LucideIcon> = {
  hero: ImageIcon,
  marquee: MoveHorizontal,
  featuredCollections: LayoutGrid,
  products: ShoppingBag,
  categories: Shapes,
  promoBanner: Megaphone,
  promoGrid: Columns2,
  editorial: BookOpen,
  brandStory: Leaf,
  imageText: PanelLeft,
  videoBanner: Clapperboard,
  testimonials: Quote,
  instagram: Camera,
  newsletter: Mail,
  countdown: Timer,
  richText: Type,
  pageHeader: Heading,
  features: ListChecks,
  contact: MessageCircle,
};

export function SectionIcon({ type, className }: { type: SectionType; className?: string }) {
  const Icon = ICONS[type];
  return <Icon className={cn("size-4 shrink-0", className)} />;
}

interface Template {
  key: string;
  type: SectionType;
  label: string;
  description: string;
  create: () => Section;
}

/** Ready-made product rows, so "Best sellers" is one click rather than a setting to find. */
const PRODUCT_ROWS: { source: "new" | "bestsellers" | "trending" | "featured" | "sale"; label: string; heading: string }[] = [
  { source: "new", label: "New arrivals", heading: "New arrivals" },
  { source: "bestsellers", label: "Best sellers", heading: "Best sellers" },
  { source: "trending", label: "Trending products", heading: "Trending now" },
  { source: "featured", label: "Featured products", heading: "Featured pieces" },
  { source: "sale", label: "Sale products", heading: "On sale" },
];

/** Starter copy so a new section is visible in the preview straight away. */
const STARTERS: Partial<Record<SectionType, Record<string, unknown>>> = {
  hero: { heading: "Your headline", description: "A short supporting line.", primaryCta: { label: "Shop now", href: "/shop" }, layout: "fullBleed", heightDesktop: "75" },
  featuredCollections: { heading: "Collections", layout: "grid" },
  categories: { heading: "Shop by category" },
  promoBanner: { heading: "Your campaign", primaryCta: { label: "Shop now", href: "/shop" }, heightDesktop: "60", heightMobile: "60" },
  editorial: { heading: "The story", body: "Tell the story behind this edit." },
  brandStory: { heading: "Our story", body: "Tell customers who you are." },
  imageText: { heading: "Your heading", body: "Add a paragraph here." },
  videoBanner: { heading: "Your headline" },
  testimonials: { heading: "Kind words" },
  instagram: { heading: "On Instagram" },
  newsletter: { heading: "Letters from the studio", description: "New drops and stories, now and then." },
  countdown: { heading: "Offer ends soon", cta: { label: "Shop the offer", href: "/shop" } },
  richText: { heading: "Your heading", body: "Add your text here." },
  pageHeader: { heading: "Page title" },
  features: { heading: "What we value" },
  contact: { heading: "Get in touch" },
};

function create(type: SectionType): Section {
  const extra = type === "countdown" ? { endsAt: new Date(Date.now() + 7 * 86400000).toISOString() } : {};
  return createSection(type, { ...STARTERS[type], ...extra } as never) as Section;
}

const TEMPLATES: Record<SectionCategory, Template[]> = {
  "Hero & banners": [],
  "Products & collections": PRODUCT_ROWS.map((r) => ({
    key: `products-${r.source}`,
    type: "products",
    label: r.label,
    description: "Fills itself from your products.",
    create: () => createSection("products", { source: r.source, heading: r.heading, link: { label: "View all", href: "/shop" } }) as Section,
  })),
  "Story & content": [],
  "Social & engagement": [],
};
for (const type of SECTION_TYPES) {
  const m = SECTION_META[type];
  TEMPLATES[m.category].push({
    key: type,
    type,
    label: type === "products" ? "Hand-picked products" : m.label,
    description: type === "products" ? "Choose the products and their order." : m.description,
    create: () => (type === "products" ? (createSection("products", { source: "manual", heading: "Our picks" }) as Section) : create(type)),
  });
}

export function SectionLibrary({ open, onClose, onAdd }: { open: boolean; onClose: () => void; onAdd: (s: Section) => void }) {
  const [q, setQ] = useState("");
  const term = q.trim().toLowerCase();
  const groups = (Object.entries(TEMPLATES) as [SectionCategory, Template[]][])
    .map(([name, items]) => ({ name, items: items.filter((t) => `${t.label} ${t.description}`.toLowerCase().includes(term)) }))
    .filter((g) => g.items.length);
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <AdminDialogContent className="flex max-h-[88dvh] flex-col gap-0 overflow-hidden p-0 sm:max-w-3xl">
        <DialogHeader className="border-b border-[#EAEAEA] p-5">
          <DialogTitle className="text-lg font-semibold">Add a section</DialogTitle>
          <DialogDescription className="text-sm text-[#666]">Pick a block. You can edit everything in it afterwards.</DialogDescription>
          <div className="mt-2">
            <SearchInput value={q} onChange={setQ} placeholder="Search sections" />
          </div>
        </DialogHeader>
        <div className="flex-1 space-y-6 overflow-y-auto p-5">
          {groups.length === 0 && <p className="py-10 text-center text-sm text-[#666]">No section matches “{q}”.</p>}
          {groups.map((g) => (
            <section key={g.name}>
              <h3 className="mb-2 text-sm font-semibold">{g.name}</h3>
              <ul className="grid gap-2 sm:grid-cols-2">
                {g.items.map((t) => (
                  <li key={t.key}>
                    <button
                      type="button"
                      onClick={() => {
                        onAdd(t.create());
                        setQ("");
                        onClose();
                      }}
                      className="flex h-full w-full items-start gap-3 rounded-lg border border-[#EAEAEA] bg-white p-3 text-left transition-colors hover:border-[#111]"
                    >
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-[#F2F2F2]">
                        <SectionIcon type={t.type} />
                      </span>
                      <span>
                        <span className="block text-sm font-medium">{t.label}</span>
                        <span className="mt-0.5 block text-xs text-[#666]">{t.description}</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </AdminDialogContent>
    </Dialog>
  );
}

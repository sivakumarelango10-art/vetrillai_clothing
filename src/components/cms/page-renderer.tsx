"use client";

import type { ComponentType } from "react";
import { useSite } from "@/cms/client/site-context";
import type { Section, SectionType } from "@/cms/schema";
import { BrandStorySection, EditorialSection, FeaturesSection, ImageTextSection, PageHeaderSection, RichTextSection } from "./sections/story";
import { CountdownSection, MarqueeSection, PromoBannerSection, PromoGridSection, VideoBannerSection } from "./sections/banners";
import { CategoriesSection, FeaturedCollectionsSection, ProductsSection } from "./sections/commerce";
import { HeroSection } from "./sections/hero";
import { ContactSection, InstagramSection, NewsletterSection, TestimonialsSection } from "./sections/social";

/* Section registry: CMS section type → storefront component. */
export const SECTION_COMPONENTS: { [K in SectionType]: ComponentType<{ section: Section<K> }> } = {
  hero: HeroSection,
  marquee: MarqueeSection,
  featuredCollections: FeaturedCollectionsSection,
  products: ProductsSection,
  categories: CategoriesSection,
  promoBanner: PromoBannerSection,
  promoGrid: PromoGridSection,
  editorial: EditorialSection,
  brandStory: BrandStorySection,
  imageText: ImageTextSection,
  videoBanner: VideoBannerSection,
  testimonials: TestimonialsSection,
  instagram: InstagramSection,
  newsletter: NewsletterSection,
  countdown: CountdownSection,
  richText: RichTextSection,
  pageHeader: PageHeaderSection,
  features: FeaturesSection,
  contact: ContactSection,
};

export function RenderSection({ section }: { section: Section }) {
  const Component = SECTION_COMPONENTS[section.type] as ComponentType<{ section: Section }> | undefined;
  if (!Component || !section.visible) return null;
  const { headingFont, headingSizeDesktop, headingSizeMobile } = section.style;
  if (!headingFont && headingSizeDesktop === 100 && headingSizeMobile === 100) return <Component section={section} />;
  // Section-level typography: overrides the theme's heading variables for everything inside.
  const vars = {
    "--sec-type-m": headingSizeMobile / 100,
    "--sec-type-d": headingSizeDesktop / 100,
    ...(headingFont ? { "--font-display": `var(--font-${headingFont})`, "--font-heading": `var(--font-${headingFont})` } : {}),
  } as React.CSSProperties;
  return (
    <div className="sec-type contents" style={vars}>
      <Component section={section} />
    </div>
  );
}

/**
 * Renders a CMS page from the site context, so the admin's live preview
 * (postMessage) updates the page instantly without a reload. Matching by id
 * keeps the preview working while a page's address is being edited.
 */
export function PageRenderer({ id }: { id: string }) {
  const page = useSite().pages.find((p) => p.id === id);
  if (!page) return null;
  return (
    <>
      {page.sections.map((s) => (
        <RenderSection key={s.id} section={s} />
      ))}
    </>
  );
}

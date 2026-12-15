import { CollectionsScroller } from "@/components/home/collections-scroller";
import { Hero } from "@/components/home/hero";
import { ProductRail } from "@/components/home/product-rail";
import {
  BestsellersGrid,
  BrandStory,
  CampaignBanner,
  CategoryShowcase,
  EditorialSection,
  InstagramGallery,
  NewsletterSection,
  PromoDuo,
  Testimonials,
  ValuesMarquee,
} from "@/components/home/sections";
import { SITE } from "@/constants/site";
import { getBestsellers, getCategories, getCollections, getNewArrivals } from "@/services/products";

export default async function HomePage() {
  const [collections, newArrivals, bestsellers, categories] = await Promise.all([getCollections(), getNewArrivals(8), getBestsellers(4), getCategories()]);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "ClothingStore",
    name: SITE.name,
    url: SITE.url,
    logo: `${SITE.url}${SITE.logo.original}`,
    sameAs: [SITE.instagram],
    slogan: SITE.tagline,
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <Hero />
      <ValuesMarquee />
      <CollectionsScroller collections={collections} />
      <ProductRail
        eyebrow="Just landed"
        title={
          <>
            New <span className="italic text-olive">arrivals</span>
          </>
        }
        products={newArrivals}
        href="/shop?sort=newest"
        linkLabel="Shop new in"
      />
      <CategoryShowcase categories={categories} />
      <CampaignBanner />
      <BestsellersGrid products={bestsellers} />
      <EditorialSection />
      <PromoDuo />
      <BrandStory />
      <Testimonials />
      <InstagramGallery />
      <NewsletterSection />
    </>
  );
}

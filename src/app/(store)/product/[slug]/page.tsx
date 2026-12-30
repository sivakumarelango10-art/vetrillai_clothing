import { ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ProductRail } from "@/components/home/product-rail";
import { ProductGallery } from "@/components/product/product-gallery";
import { NotifyMe } from "@/components/product/notify-me";
import { ProductInfo } from "@/components/product/product-info";
import { RecentlyViewed } from "@/components/product/recently-viewed";
import { Reviews } from "@/components/product/reviews";
import { LuxeLink } from "@/components/shared/luxe-button";
import { categoryName } from "@/cms/catalog";
import { getContent } from "@/cms/content";
import { getReviews } from "@/server/live-data";
import { getProductBySlug, getProductSlugs, getRelatedProducts, getSoldOutBySlug } from "@/services/products";
import type { Product, ReviewSummary } from "@/types";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://vetrillai-clothing.vercel.app";

/* Pages added in the admin after a build have no prerendered shell, so render them in full on the first visit instead of failing. */
export const instant = false;

export async function generateStaticParams() {
  const slugs = await getProductSlugs();
  return slugs.map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) {
    const soldOut = await getSoldOutBySlug(slug);
    return soldOut ? { title: `${soldOut.name} is out of stock`, robots: { index: false } } : { title: "Product not found" };
  }
  const price = product.salePrice ?? product.price;
  const image = product.seo.ogImage;
  return {
    title: product.seo.title || product.name,
    description: product.seo.description || `${product.subtitle}. ${product.description.slice(0, 140)}…`,
    alternates: { canonical: product.seo.canonical || `/product/${product.slug}` },
    openGraph: {
      title: product.seo.title || product.name,
      description: product.subtitle,
      images: image ? [{ url: image, alt: product.name }] : product.images.slice(0, 3).map((i) => ({ url: i.src, width: 1200, height: 1600, alt: i.alt })),
    },
    other: { "product:price:amount": String(price), "product:price:currency": "INR" },
  };
}

/** For an old link, a bag or a wishlist: every list of the shop leaves this piece out until a size is back. */
function SoldOut({ product, related }: { product: Product; related: Product[] }) {
  return (
    <>
      <div className="container-luxe flex min-h-[55svh] flex-col items-center justify-center py-20 text-center">
        <p className="eyebrow text-olive">Out of stock</p>
        <h1 className="display-md mt-4">{product.name}</h1>
        <p className="mt-4 max-w-md text-sm text-taupe">Every size of this piece is sold. It comes back to the shop as soon as we have it again, and we can let you know.</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <NotifyMe product={{ id: product.id, slug: product.slug }} />
          <LuxeLink href="/shop">See what&apos;s in stock</LuxeLink>
        </div>
      </div>
      <div className="bg-paper">
        <ProductRail eyebrow="In stock now" title="You may also love" products={related} href="/shop" />
      </div>
    </>
  );
}

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) {
    const soldOut = await getSoldOutBySlug(slug);
    if (!soldOut) notFound();
    return <SoldOut product={soldOut} related={await getRelatedProducts(soldOut, 8)} />;
  }
  const related = await getRelatedProducts(product, 8);
  const { catalog, settings } = await getContent();
  // Reviews are an extra: when they can't be read, the product must still open and sell.
  const reviews = await getReviews(product.id).catch((e) => {
    console.error("[store] reviews unavailable", e);
    return { reviews: [], distribution: [0, 0, 0, 0, 0] } satisfies ReviewSummary;
  });

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: product.description,
    image: product.images.map((i) => new URL(i.src, SITE_URL).href),
    sku: product.sku || product.id,
    brand: { "@type": "Brand", name: settings.store.name },
    ...(product.reviewCount > 0 && { aggregateRating: { "@type": "AggregateRating", ratingValue: product.rating, reviewCount: product.reviewCount } }),
    offers: {
      "@type": "Offer",
      priceCurrency: "INR",
      price: product.salePrice ?? product.price,
      availability: product.stockStatus === "out_of_stock" ? "https://schema.org/OutOfStock" : "https://schema.org/InStock",
      url: `${SITE_URL}/product/${product.slug}`,
      hasMerchantReturnPolicy: { "@type": "MerchantReturnPolicy", applicableCountry: "IN", returnPolicyCategory: "https://schema.org/MerchantReturnNotPermitted" },
    },
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <div className="container-luxe pt-6 pb-16 lg:pt-8">
        <nav aria-label="Breadcrumb" className="mb-6 flex items-center gap-1.5 overflow-hidden text-xs text-taupe touch:mb-2 [&_a]:inline-flex [&_a]:shrink-0 [&_a]:items-center touch:[&_a]:min-h-11 touch:[&_a]:min-w-11">
          <Link href="/" className="hover:text-ink">Home</Link>
          <ChevronRight className="size-3 shrink-0" />
          <Link href={`/shop?category=${product.category}`} className="shrink-0 hover:text-ink">{categoryName(catalog, product.category)}</Link>
          <ChevronRight className="size-3 shrink-0" />
          <span className="truncate text-ink/80" aria-current="page">{product.name}</span>
        </nav>
        <div className="grid gap-10 lg:grid-cols-12 lg:gap-14">
          <div className="min-w-0 lg:col-span-7">
            <div className="lg:sticky lg:top-[calc(var(--header-h)+1.5rem)]">
              <ProductGallery images={product.images} name={product.name} />
            </div>
          </div>
          <div className="min-w-0 lg:col-span-5 xl:col-span-4 xl:col-start-9">
            <ProductInfo product={product} />
          </div>
        </div>
      </div>
      <Reviews product={product} summary={reviews} />
      <div className="bg-paper">
        <ProductRail eyebrow="Complete the look" title={<>You may also <span className="italic text-olive">love</span></>} products={related} href={`/shop?category=${product.category}`} linkLabel="Shop the category" />
      </div>
      <RecentlyViewed excludeSlug={product.slug} />
    </>
  );
}

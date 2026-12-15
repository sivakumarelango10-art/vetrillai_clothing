import { ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ProductRail } from "@/components/home/product-rail";
import { ProductGallery } from "@/components/product/product-gallery";
import { ProductInfo } from "@/components/product/product-info";
import { RecentlyViewed } from "@/components/product/recently-viewed";
import { Reviews } from "@/components/product/reviews";
import { SITE } from "@/constants/site";
import { getCategoryName, getProductBySlug, getProductSlugs, getRelatedProducts } from "@/services/products";

export async function generateStaticParams() {
  const slugs = await getProductSlugs();
  return slugs.map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) return { title: "Product not found" };
  const price = product.salePrice ?? product.price;
  return {
    title: product.name,
    description: `${product.subtitle}. ${product.description.slice(0, 140)}…`,
    alternates: { canonical: `/product/${product.slug}` },
    openGraph: {
      title: `${product.name} · ${SITE.shortName}`,
      description: product.subtitle,
      images: product.images.slice(0, 3).map((i) => ({ url: i.src, width: 1200, height: 1600, alt: i.alt })),
    },
    other: { "product:price:amount": String(price), "product:price:currency": "INR" },
  };
}

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) notFound();
  const related = await getRelatedProducts(product, 8);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: product.description,
    image: product.images.map((i) => `${SITE.url}${i.src}`),
    sku: product.id,
    brand: { "@type": "Brand", name: SITE.name },
    aggregateRating: { "@type": "AggregateRating", ratingValue: product.rating, reviewCount: product.reviewCount },
    offers: {
      "@type": "Offer",
      priceCurrency: "INR",
      price: product.salePrice ?? product.price,
      availability: product.stockStatus === "out_of_stock" ? "https://schema.org/OutOfStock" : "https://schema.org/InStock",
      url: `${SITE.url}/product/${product.slug}`,
    },
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <div className="container-luxe pt-6 pb-16 lg:pt-8">
        <nav aria-label="Breadcrumb" className="mb-6 flex items-center gap-1.5 overflow-hidden text-xs text-taupe">
          <Link href="/" className="hover:text-ink">Home</Link>
          <ChevronRight className="size-3 shrink-0" />
          <Link href={`/shop?category=${product.category}`} className="shrink-0 hover:text-ink">{getCategoryName(product.category)}</Link>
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
      <Reviews product={product} />
      <div className="bg-paper">
        <ProductRail eyebrow="Complete the look" title={<>You may also <span className="italic text-olive">love</span></>} products={related} href={`/shop?category=${product.category}`} linkLabel="Shop the category" />
      </div>
      <RecentlyViewed excludeSlug={product.slug} />
    </>
  );
}

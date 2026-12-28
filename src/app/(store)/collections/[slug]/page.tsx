import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CollectionHero } from "@/components/shop/collection-hero";
import { ProductGrid } from "@/components/product/product-grid";
import { Reveal } from "@/components/motion/reveal";
import { getCollection, getCollections } from "@/services/products";

/* Pages added in the admin after a build have no prerendered shell, so render them in full on the first visit instead of failing. */
export const instant = false;

export async function generateStaticParams() {
  const collections = await getCollections();
  return collections.length ? collections.map((c) => ({ slug: c.slug })) : [{ slug: "__none__" }];
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const data = await getCollection(slug);
  if (!data) return { title: "Collection not found" };
  return {
    title: data.collection.seo.title || data.collection.name,
    description: data.collection.seo.description || data.collection.description,
    alternates: { canonical: data.collection.seo.canonical || `/collections/${slug}` },
    openGraph: { images: data.collection.seo.ogImage || data.collection.banner ? [{ url: data.collection.seo.ogImage || data.collection.banner, alt: data.collection.name }] : undefined },
  };
}

export default async function CollectionPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const data = await getCollection(slug);
  if (!data) notFound();
  const all = await getCollections();
  const { collection, products } = data;

  return (
    <>
      <CollectionHero collection={collection} count={products.length} />
      <div className="container-luxe py-16 lg:py-24">
        <h2 className="sr-only">Pieces in this collection</h2>
        <ProductGrid products={products} columns={collection.layout === "auto" ? undefined : collection.layout === "grid3" ? 3 : 4} />
        <Reveal className="mt-24 border-t border-ink/10 pt-12">
          <p className="eyebrow mb-6 text-taupe">More collections</p>
          <ul className="flex flex-wrap gap-x-10 gap-y-4">
            {all
              .filter((c) => c.slug !== slug)
              .map((c) => (
                <li key={c.slug}>
                  <Link href={`/collections/${c.slug}`} className="inline-flex min-h-11 items-center gap-2 font-display text-3xl transition-colors hover:text-olive sm:text-4xl">
                    {c.name} <span className="text-taupe">→</span>
                  </Link>
                </li>
              ))}
          </ul>
        </Reveal>
      </div>
    </>
  );
}

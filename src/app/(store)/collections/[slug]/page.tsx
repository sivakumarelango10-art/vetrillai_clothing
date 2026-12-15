import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CollectionHero } from "@/components/shop/collection-hero";
import { ProductGrid } from "@/components/product/product-grid";
import { Reveal } from "@/components/motion/reveal";
import { getCollection, getCollections } from "@/services/products";

export async function generateStaticParams() {
  const collections = await getCollections();
  return collections.map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const data = await getCollection(slug);
  if (!data) return { title: "Collection not found" };
  return {
    title: data.collection.name,
    description: data.collection.description,
    alternates: { canonical: `/collections/${slug}` },
    openGraph: { images: [{ url: data.collection.banner, width: 1920, height: 1080, alt: data.collection.name }] },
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
        <ProductGrid products={products} priorityCount={4} />
        <Reveal className="mt-24 border-t border-ink/10 pt-12">
          <p className="eyebrow mb-6 text-taupe">More collections</p>
          <ul className="flex flex-wrap gap-x-10 gap-y-4">
            {all
              .filter((c) => c.slug !== slug)
              .map((c) => (
                <li key={c.slug}>
                  <Link href={`/collections/${c.slug}`} className="font-display text-3xl transition-colors hover:text-olive sm:text-4xl">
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

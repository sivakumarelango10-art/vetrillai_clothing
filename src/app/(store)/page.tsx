import type { Metadata } from "next";
import { getContent } from "@/cms/content";
import { buildMetadata } from "@/cms/seo";
import { PageRenderer } from "@/components/cms/page-renderer";

export async function generateMetadata(): Promise<Metadata> {
  const content = await getContent();
  const page = content.pages.find((p) => p.slug === "home");
  return { ...buildMetadata(content, { seo: page?.seo }, "/"), title: { absolute: page?.seo.title || content.settings.seo.defaultTitle } };
}

export default async function HomePage() {
  const content = await getContent();
  const page = content.pages.find((p) => p.slug === "home");
  const store = content.settings.store;
  const url = process.env.NEXT_PUBLIC_SITE_URL ?? "https://vetrillai-clothing.vercel.app";
  const jsonLd = { "@context": "https://schema.org", "@type": "ClothingStore", name: store.name, url, logo: content.header.logo ? new URL(content.header.logo, url).href : undefined, sameAs: [store.instagram].filter(Boolean), slogan: store.tagline };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      {page && <PageRenderer id={page.id} />}
    </>
  );
}

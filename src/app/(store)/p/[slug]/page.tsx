import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getContent } from "@/cms/content";
import { buildMetadata } from "@/cms/seo";
import { PageRenderer } from "@/components/cms/page-renderer";

/* Custom pages built in the admin Page Builder: campaign pages, landing pages, etc. */

const BUILT_IN = new Set(["home", "about", "contact"]);

/* Pages added in the admin after a build have no prerendered shell, so render them in full on the first visit instead of failing. */
export const instant = false;

export async function generateStaticParams() {
  const content = await getContent();
  const slugs = content.pages.filter((p) => !BUILT_IN.has(p.slug)).map((p) => ({ slug: p.slug }));
  return slugs.length ? slugs : [{ slug: "__none__" }];
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const content = await getContent();
  const page = content.pages.find((p) => p.slug === slug && !BUILT_IN.has(p.slug));
  return page ? buildMetadata(content, page, `/p/${slug}`) : { title: "Page not found" };
}

export default async function CustomPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const content = await getContent();
  const page = content.pages.find((p) => p.slug === slug);
  if (!page || BUILT_IN.has(slug)) notFound();
  return <PageRenderer id={page.id} />;
}

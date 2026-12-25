import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getContent } from "@/cms/content";
import { buildMetadata } from "@/cms/seo";
import { PageRenderer } from "@/components/cms/page-renderer";

export async function generateMetadata(): Promise<Metadata> {
  const content = await getContent();
  const page = content.pages.find((p) => p.slug === "contact");
  return page ? buildMetadata(content, page, "/contact") : {};
}

export default async function Page() {
  const content = await getContent();
  const page = content.pages.find((p) => p.slug === "contact");
  if (!page) notFound();
  return <PageRenderer id={page.id} />;
}

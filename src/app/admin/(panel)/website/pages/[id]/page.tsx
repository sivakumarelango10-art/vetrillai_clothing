import type { Metadata } from "next";
import { PageBuilder } from "@/components/admin/website/page-builder";

export const metadata: Metadata = { title: "Edit page" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <PageBuilder key={id} pageId={id} />;
}

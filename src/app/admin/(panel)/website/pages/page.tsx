import type { Metadata } from "next";
import { PagesList } from "@/components/admin/website/pages-list";

export const metadata: Metadata = { title: "Page builder" };

export default function Page() {
  return <PagesList />;
}

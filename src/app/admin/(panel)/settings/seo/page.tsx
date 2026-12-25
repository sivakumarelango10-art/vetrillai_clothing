import type { Metadata } from "next";
import { SeoSettings } from "@/components/admin/content/content-screens";

export const metadata: Metadata = { title: "SEO" };

export default function Page() {
  return <SeoSettings />;
}

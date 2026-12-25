import type { Metadata } from "next";
import { HomepageBuilder } from "@/components/admin/website/page-builder";

export const metadata: Metadata = { title: "Homepage builder" };

export default function Page() {
  return <HomepageBuilder />;
}

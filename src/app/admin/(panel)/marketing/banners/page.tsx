import type { Metadata } from "next";
import { BannersScreen } from "@/components/admin/marketing/banners";

export const metadata: Metadata = { title: "Promotional banners" };

export default function Page() {
  return <BannersScreen />;
}

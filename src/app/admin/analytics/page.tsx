import type { Metadata } from "next";
import { AnalyticsAdmin } from "@/components/admin/admin-views";

export const metadata: Metadata = { title: "Analytics" };

export default function Page() {
  return <AnalyticsAdmin />;
}

import type { Metadata } from "next";
import { AnalyticsScreen } from "@/components/admin/store/operations";

export const metadata: Metadata = { title: "Analytics" };

export default function Page() {
  return <AnalyticsScreen />;
}

import type { Metadata } from "next";
import { AnalyticsScreen } from "@/components/admin/store/operations";
import { revenueByMonth, trafficSources } from "@/data/admin";

export const metadata: Metadata = { title: "Analytics" };

export default function Page() {
  return <AnalyticsScreen months={revenueByMonth} sources={trafficSources} />;
}

import type { Metadata } from "next";
import { CampaignsScreen } from "@/components/admin/marketing/campaigns";

export const metadata: Metadata = { title: "Campaigns" };

export default function Page() {
  return <CampaignsScreen />;
}

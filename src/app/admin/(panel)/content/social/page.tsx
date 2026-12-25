import type { Metadata } from "next";
import { SocialScreen } from "@/components/admin/content/content-screens";

export const metadata: Metadata = { title: "Social gallery" };

export default function Page() {
  return <SocialScreen />;
}

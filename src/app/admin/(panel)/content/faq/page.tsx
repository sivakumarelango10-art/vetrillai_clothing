import type { Metadata } from "next";
import { FaqScreen } from "@/components/admin/content/content-screens";

export const metadata: Metadata = { title: "FAQ" };

export default function Page() {
  return <FaqScreen />;
}

import type { Metadata } from "next";
import { GeneralSettings } from "@/components/admin/content/content-screens";

export const metadata: Metadata = { title: "General" };

export default function Page() {
  return <GeneralSettings />;
}

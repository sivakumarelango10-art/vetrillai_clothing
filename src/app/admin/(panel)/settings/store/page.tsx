import type { Metadata } from "next";
import { StoreSettings } from "@/components/admin/content/content-screens";

export const metadata: Metadata = { title: "Store information" };

export default function Page() {
  return <StoreSettings />;
}

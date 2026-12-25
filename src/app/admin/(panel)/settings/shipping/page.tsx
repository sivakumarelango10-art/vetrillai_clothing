import type { Metadata } from "next";
import { ShippingSettings } from "@/components/admin/content/content-screens";

export const metadata: Metadata = { title: "Shipping" };

export default function Page() {
  return <ShippingSettings />;
}

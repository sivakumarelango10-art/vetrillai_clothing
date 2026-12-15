import type { Metadata } from "next";
import { LegalPage } from "@/components/shared/page-header";
import { shippingPolicy } from "@/data/legal";

export const metadata: Metadata = {
  title: "Shipping Policy",
  description: "Dispatch times, delivery estimates and shipping charges for Vetrillai orders across India.",
  alternates: { canonical: "/shipping-policy" },
};

export default function Page() {
  return <LegalPage eyebrow="Customer care" title="Shipping Policy" updated="15 December 2026" sections={shippingPolicy} />;
}

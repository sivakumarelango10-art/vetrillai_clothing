import type { Metadata } from "next";
import { LegalPage } from "@/components/shared/page-header";
import { returnPolicy } from "@/data/legal";

export const metadata: Metadata = {
  title: "Return & Refund Policy",
  description: "Our policy on damaged items, refunds and cancellations.",
  alternates: { canonical: "/returns" },
};

export default function Page() {
  return <LegalPage eyebrow="Customer care" title="Return & Refund Policy" updated="15 December 2026" sections={returnPolicy} />;
}

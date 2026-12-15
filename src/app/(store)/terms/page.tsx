import type { Metadata } from "next";
import { LegalPage } from "@/components/shared/page-header";
import { terms } from "@/data/legal";

export const metadata: Metadata = {
  title: "Terms & Conditions",
  description: "The terms that apply when you browse and shop at Vetrillai Clothing.",
  alternates: { canonical: "/terms" },
};

export default function Page() {
  return <LegalPage eyebrow="Legal" title="Terms & Conditions" updated="15 December 2026" sections={terms} />;
}

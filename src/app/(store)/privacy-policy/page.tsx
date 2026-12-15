import type { Metadata } from "next";
import { LegalPage } from "@/components/shared/page-header";
import { privacyPolicy } from "@/data/legal";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "How Vetrillai Clothing collects, uses and protects your personal information.",
  alternates: { canonical: "/privacy-policy" },
};

export default function Page() {
  return <LegalPage eyebrow="Legal" title="Privacy Policy" updated="15 December 2026" sections={privacyPolicy} />;
}

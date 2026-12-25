import type { Metadata } from "next";
import { TestimonialsScreen } from "@/components/admin/content/content-screens";

export const metadata: Metadata = { title: "Testimonials" };

export default function Page() {
  return <TestimonialsScreen />;
}

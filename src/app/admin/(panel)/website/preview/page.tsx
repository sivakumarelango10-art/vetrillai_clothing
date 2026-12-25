import type { Metadata } from "next";
import { LivePreview } from "@/components/admin/website/live-preview";

export const metadata: Metadata = { title: "Live preview" };

export default function Page() {
  return <LivePreview />;
}

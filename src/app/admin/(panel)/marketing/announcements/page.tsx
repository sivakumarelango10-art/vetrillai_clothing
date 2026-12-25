import type { Metadata } from "next";
import { HeaderEditor } from "@/components/admin/website/header-editor";

export const metadata: Metadata = { title: "Announcement bar" };

export default function Page() {
  return <HeaderEditor initialTab="bar" />;
}

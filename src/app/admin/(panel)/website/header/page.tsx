import type { Metadata } from "next";
import { HeaderEditor } from "@/components/admin/website/header-editor";

export const metadata: Metadata = { title: "Header & navigation" };

export default function Page() {
  return <HeaderEditor />;
}

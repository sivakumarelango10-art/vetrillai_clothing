import type { Metadata } from "next";
import { FooterEditor } from "@/components/admin/website/footer-editor";

export const metadata: Metadata = { title: "Footer editor" };

export default function Page() {
  return <FooterEditor />;
}

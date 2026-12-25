import type { Metadata } from "next";
import { DesignEditor } from "@/components/admin/website/design-editor";

export const metadata: Metadata = { title: "Design settings" };

export default function Page() {
  return <DesignEditor />;
}

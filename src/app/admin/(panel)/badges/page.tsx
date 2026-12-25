import type { Metadata } from "next";
import { BadgesEditor } from "@/components/admin/store/badges-editor";

export const metadata: Metadata = { title: "Product badges" };

export default function Page() {
  return <BadgesEditor />;
}

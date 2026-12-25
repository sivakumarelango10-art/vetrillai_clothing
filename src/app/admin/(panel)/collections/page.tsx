import type { Metadata } from "next";
import { CollectionsScreen } from "@/components/admin/store/taxonomy";

export const metadata: Metadata = { title: "Collections" };

export default function Page() {
  return <CollectionsScreen />;
}

import type { Metadata } from "next";
import { CategoriesScreen } from "@/components/admin/store/taxonomy";

export const metadata: Metadata = { title: "Categories" };

export default function Page() {
  return <CategoriesScreen />;
}

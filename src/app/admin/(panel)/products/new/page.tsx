import type { Metadata } from "next";
import { NewProduct } from "@/components/admin/store/products-table";

export const metadata: Metadata = { title: "Add product" };

export default function Page() {
  return <NewProduct />;
}

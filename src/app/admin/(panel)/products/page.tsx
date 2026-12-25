import type { Metadata } from "next";
import { ProductsTable } from "@/components/admin/store/products-table";

export const metadata: Metadata = { title: "Products" };

export default function Page() {
  return <ProductsTable />;
}

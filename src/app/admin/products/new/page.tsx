import type { Metadata } from "next";
import { ProductForm } from "@/components/admin/products-admin";

export const metadata: Metadata = { title: "Add Product" };

export default function Page() {
  return <ProductForm />;
}

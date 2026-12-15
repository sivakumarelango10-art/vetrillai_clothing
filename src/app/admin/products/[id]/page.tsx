import type { Metadata } from "next";
import { ProductForm } from "@/components/admin/products-admin";
import { products } from "@/data/products";

export const metadata: Metadata = { title: "Edit Product" };

export async function generateStaticParams() {
  return products.map((p) => ({ id: p.id }));
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ProductForm productId={id} />;
}

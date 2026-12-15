import type { Metadata } from "next";
import { Suspense } from "react";
import { ShopSkeleton, ShopView } from "@/components/shop/shop-view";
import { getProducts } from "@/services/products";

export const metadata: Metadata = {
  title: "Shop All — Kurtis, Maxi Dresses & Co-ord Sets",
  description: "Shop Vetrillai's full collection of three-piece sets, co-ords, maxi dresses and kurtis in cotton, linen and handloom. Sizes XS to XXL.",
  alternates: { canonical: "/shop" },
};

export default async function ShopPage() {
  const products = await getProducts();
  return (
    <Suspense fallback={<ShopSkeleton />}>
      <ShopView products={products} intro="Fully lined, breathable and made in small batches. Filter by fabric, size and colour to find the piece that tells your story." />
    </Suspense>
  );
}

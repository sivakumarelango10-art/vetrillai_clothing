import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { OrderDetail } from "@/components/account/order-detail";
import { getMyOrders, getOrder } from "@/services/commerce";

export const metadata: Metadata = { title: "Order Details", robots: { index: false } };

export async function generateStaticParams() {
  const orders = await getMyOrders();
  return orders.map((o) => ({ id: o.id }));
}

export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const order = await getOrder(id);
  if (!order) notFound();
  return <OrderDetail order={order} />;
}

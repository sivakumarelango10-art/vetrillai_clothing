import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { OrderDetail } from "@/components/account/order-detail";
import { myOrder } from "@/server/orders";
import { razorpayReady } from "@/server/razorpay";
import { requireUserPage } from "@/server/session";

export const metadata: Metadata = { title: "Order Details", robots: { index: false } };

export const instant = false;

export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUserPage(`/account/orders/${id}`);
  const order = await myOrder(user.id, id);
  if (!order) notFound();
  return <OrderDetail order={order} canPay={razorpayReady()} />;
}

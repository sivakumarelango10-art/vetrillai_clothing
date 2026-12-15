import type { Metadata } from "next";
import { OrdersList } from "@/components/account/account-views";
import { getMyOrders } from "@/services/commerce";

export const metadata: Metadata = { title: "My Orders", robots: { index: false } };

export default async function OrdersPage() {
  const orders = await getMyOrders();
  return (
    <div>
      <h2 className="mb-6 font-display text-3xl">Orders &amp; tracking</h2>
      <OrdersList orders={orders} />
    </div>
  );
}

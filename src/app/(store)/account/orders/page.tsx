import type { Metadata } from "next";
import { OrdersList } from "@/components/account/account-views";
import { myOrders } from "@/server/orders";
import { requireUserPage } from "@/server/session";

export const metadata: Metadata = { title: "My Orders", robots: { index: false } };

export default async function OrdersPage() {
  const user = await requireUserPage("/account/orders");
  return (
    <div>
      <h2 className="mb-6 font-display text-3xl">Orders &amp; tracking</h2>
      <OrdersList orders={await myOrders(user.id, 200)} />
    </div>
  );
}

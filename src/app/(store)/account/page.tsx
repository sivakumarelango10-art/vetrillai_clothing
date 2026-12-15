import type { Metadata } from "next";
import { AccountOverview } from "@/components/account/account-views";
import { getMyOrders } from "@/services/commerce";

export const metadata: Metadata = { title: "My Account", robots: { index: false } };

export default async function AccountPage() {
  const orders = await getMyOrders();
  return <AccountOverview orders={orders} />;
}

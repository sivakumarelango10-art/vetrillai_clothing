import type { Metadata } from "next";
import { AccountOverview } from "@/components/account/account-views";
import { myOrders } from "@/server/orders";
import { requireUserPage } from "@/server/session";

export const metadata: Metadata = { title: "My Account", robots: { index: false } };

export default async function AccountPage() {
  const user = await requireUserPage("/account");
  return <AccountOverview user={user} orders={await myOrders(user.id, 200)} />;
}

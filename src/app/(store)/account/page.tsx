import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AccountOverview } from "@/components/account/account-views";
import { isStaff } from "@/lib/admin-sections";
import { myOrders } from "@/server/orders";
import { requireUserPage } from "@/server/session";

export const metadata: Metadata = { title: "My Account", robots: { index: false } };

export default async function AccountPage() {
  const user = await requireUserPage("/account");
  // The store's account links all lead here; an administrator's account is the admin panel.
  if (isStaff(user.role)) redirect("/admin");
  return <AccountOverview user={user} orders={await myOrders(user.id, 200)} />;
}

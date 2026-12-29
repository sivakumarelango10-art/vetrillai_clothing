import type { Metadata } from "next";
import { NoticeList } from "@/components/account/notices";
import { myNotices } from "@/server/orders";
import { requireUserPage } from "@/server/session";

export const metadata: Metadata = { title: "Notifications", robots: { index: false } };

export default async function NotificationsPage() {
  const user = await requireUserPage("/account/notifications");
  return (
    <div>
      <h2 className="mb-6 font-display text-3xl">Notifications</h2>
      <NoticeList notices={await myNotices(user.id)} />
    </div>
  );
}

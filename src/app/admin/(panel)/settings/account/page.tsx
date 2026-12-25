import type { Metadata } from "next";
import { AccountScreen } from "@/components/admin/content/account-screen";

export const metadata: Metadata = { title: "Account" };

export default function Page() {
  return <AccountScreen />;
}

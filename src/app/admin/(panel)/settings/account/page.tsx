import type { Metadata } from "next";
import { AccountScreen } from "@/components/admin/content/content-screens";

export const metadata: Metadata = { title: "Account" };

export default function Page() {
  return <AccountScreen />;
}

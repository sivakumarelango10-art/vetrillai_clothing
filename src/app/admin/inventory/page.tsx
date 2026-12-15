import type { Metadata } from "next";
import { InventoryAdmin } from "@/components/admin/admin-views";

export const metadata: Metadata = { title: "Inventory" };

export default function Page() {
  return <InventoryAdmin />;
}

import type { Metadata } from "next";
import { InventoryScreen } from "@/components/admin/store/inventory";

export const metadata: Metadata = { title: "Inventory" };

export default function Page() {
  return <InventoryScreen />;
}

import type { Metadata } from "next";
import { InventoryScreen } from "@/components/admin/store/operations";

export const metadata: Metadata = { title: "Inventory" };

export default function Page() {
  return <InventoryScreen />;
}

import type { Metadata } from "next";
import { OrdersScreen } from "@/components/admin/store/operations";

export const metadata: Metadata = { title: "Orders" };

export default function Page() {
  return <OrdersScreen />;
}

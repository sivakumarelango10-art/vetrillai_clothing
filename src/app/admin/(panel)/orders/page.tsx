import type { Metadata } from "next";
import { OrdersScreen } from "@/components/admin/store/orders";

export const metadata: Metadata = { title: "Orders" };

export default function Page() {
  return <OrdersScreen />;
}

import type { Metadata } from "next";
import { CustomersAdmin } from "@/components/admin/admin-views";

export const metadata: Metadata = { title: "Customers" };

export default function Page() {
  return <CustomersAdmin />;
}

import type { Metadata } from "next";
import { CustomersScreen } from "@/components/admin/store/operations";
import { customers } from "@/data/admin";

export const metadata: Metadata = { title: "Customers" };

export default function Page() {
  return <CustomersScreen customers={customers} />;
}

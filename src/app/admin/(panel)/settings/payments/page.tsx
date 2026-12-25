import type { Metadata } from "next";
import { PaymentSettings } from "@/components/admin/content/content-screens";

export const metadata: Metadata = { title: "Payments" };

export default function Page() {
  return <PaymentSettings />;
}

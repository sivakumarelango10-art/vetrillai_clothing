import type { Metadata } from "next";
import { CouponsScreen } from "@/components/admin/marketing/coupons";

export const metadata: Metadata = { title: "Coupons" };

export default function Page() {
  return <CouponsScreen />;
}

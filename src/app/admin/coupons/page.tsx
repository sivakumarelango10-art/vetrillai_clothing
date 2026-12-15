import type { Metadata } from "next";
import { CouponsAdmin } from "@/components/admin/admin-views";

export const metadata: Metadata = { title: "Coupons" };

export default function Page() {
  return <CouponsAdmin />;
}

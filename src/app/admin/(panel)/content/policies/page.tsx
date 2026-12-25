import type { Metadata } from "next";
import { PoliciesScreen } from "@/components/admin/content/content-screens";

export const metadata: Metadata = { title: "Policies" };

export default function Page() {
  return <PoliciesScreen />;
}

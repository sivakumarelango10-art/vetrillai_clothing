import type { Metadata } from "next";
import { SettingsAdmin } from "@/components/admin/admin-views";

export const metadata: Metadata = { title: "Settings" };

export default function Page() {
  return <SettingsAdmin />;
}

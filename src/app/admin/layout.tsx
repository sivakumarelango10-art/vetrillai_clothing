import type { Metadata } from "next";
import { AdminShell } from "@/components/admin/admin-shell";

export const metadata: Metadata = {
  title: { default: "Admin", template: "%s · Vetrillai Admin" },
  robots: { index: false, follow: false },
};

/* NOTE: No authorization yet. Protect /admin with Supabase Auth + an admin role (proxy.ts) in the next phase. */
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <AdminShell>{children}</AdminShell>;
}

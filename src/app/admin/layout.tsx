import type { Metadata } from "next";

export const metadata: Metadata = {
  title: { default: "Admin", template: "%s · Vetrillai Admin" },
  robots: { index: false, follow: false },
};

/* The admin keeps its own fixed white & black palette (.admin-theme),
   independent of the storefront theme edited in Design Settings. */
export default function AdminRootLayout({ children }: { children: React.ReactNode }) {
  return <div className="admin-theme min-h-dvh">{children}</div>;
}

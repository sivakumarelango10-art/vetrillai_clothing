import type { Metadata } from "next";
import { VersionHistory } from "@/components/admin/website/versions";

export const metadata: Metadata = { title: "Version history" };

export default function Page() {
  return <VersionHistory />;
}

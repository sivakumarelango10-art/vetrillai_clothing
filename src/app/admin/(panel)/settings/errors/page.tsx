import type { Metadata } from "next";
import { ErrorLogScreen } from "@/components/admin/store/error-log";

export const metadata: Metadata = { title: "Error log" };

export default function Page() {
  return <ErrorLogScreen />;
}

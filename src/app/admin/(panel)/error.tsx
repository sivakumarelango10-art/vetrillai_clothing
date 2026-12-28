"use client";

import { ErrorScreen } from "@/components/shared/error-screen";

/** One admin screen failed; the menu around it keeps working. */
export default function AdminError({ error, retry }: { error: unknown; retry: () => void }) {
  return <ErrorScreen error={error} retry={retry} home="/admin" homeLabel="Go to dashboard" />;
}

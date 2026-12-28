"use client";

import { WifiOff } from "lucide-react";
import { useOnline } from "./error-screen";

/** Says when the connection is gone, and disappears by itself when it's back. */
export function OfflineNotice() {
  const online = useOnline();
  return (
    <div role="status" className="pointer-events-none fixed inset-x-0 top-[max(0.75rem,env(safe-area-inset-top))] z-[120] flex justify-center px-4">
      {!online && (
        <p className="flex items-center gap-2.5 bg-ink px-4 py-3 text-sm text-ivory shadow-lg">
          <WifiOff className="size-4 shrink-0" /> You&apos;re offline. Some things won&apos;t work until you reconnect.
        </p>
      )}
    </div>
  );
}

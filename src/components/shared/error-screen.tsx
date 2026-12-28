"use client";

import { useEffect, useSyncExternalStore } from "react";
import { ErrorView } from "./error-view";
import { LuxeButton, LuxeLink } from "./luxe-button";

const watch = (run: () => void) => {
  window.addEventListener("online", run);
  window.addEventListener("offline", run);
  return () => {
    window.removeEventListener("online", run);
    window.removeEventListener("offline", run);
  };
};
/** Whether the browser has a network connection. */
export const useOnline = () => useSyncExternalStore(watch, () => navigator.onLine, () => true);

/** What an error.tsx file shows. The server's own message never reaches the browser, only a reference to it. */
export function ErrorScreen({ error, retry, layout, home = "/", homeLabel = "Go to homepage" }: { error: unknown; retry: () => void; layout?: "page" | "section"; home?: string; homeLabel?: string }) {
  const online = useOnline();
  useEffect(() => {
    console.error(error);
  }, [error]);
  const digest = typeof error === "object" && error !== null && "digest" in error ? String(error.digest) : undefined;
  // Set by serviceError() in src/server/db.ts when the database was slow or away.
  const status = Number(/^(50[34])-/.exec(digest ?? "")?.[1] ?? 500);
  // After a new release an open page can ask for a script that is gone; only a full reload helps.
  const stale = error instanceof Error && (error.name === "ChunkLoadError" || /Failed to load chunk|dynamically imported module/i.test(error.message));
  return (
    <ErrorView
      layout={layout}
      status={online ? status : 0}
      title={online ? undefined : "You're offline"}
      message={online ? undefined : "Check your internet connection, then try again."}
      reference={online ? digest : undefined}
      actions={
        <>
          <LuxeButton type="button" onClick={() => (stale ? window.location.reload() : retry())}>
            Try again
          </LuxeButton>
          <LuxeLink href={home} variant="outline">
            {homeLabel}
          </LuxeLink>
        </>
      }
    />
  );
}

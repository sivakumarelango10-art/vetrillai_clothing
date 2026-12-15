"use client";

import { useEffect } from "react";
import { LuxeButton, LuxeLink } from "@/components/shared/luxe-button";

export default function StoreError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <div className="container-luxe flex flex-col items-center py-28 text-center">
      <p className="eyebrow text-olive">Something went wrong</p>
      <h1 className="display-md mt-4">A thread came loose.</h1>
      <p className="mt-3 max-w-md text-sm text-taupe">We couldn&apos;t load this page. Please try again — if it keeps happening, let us know.</p>
      <div className="mt-10 flex flex-wrap justify-center gap-3">
        <LuxeButton onClick={reset}>Try again</LuxeButton>
        <LuxeLink href="/" variant="outline">Back to home</LuxeLink>
      </div>
    </div>
  );
}

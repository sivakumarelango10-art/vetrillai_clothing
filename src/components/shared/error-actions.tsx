"use client";

import { useRouter } from "next/navigation";
import { LuxeButton } from "./luxe-button";

/** Returns to the previous page, or to the homepage when this was the first one. */
export function GoBackButton({ children = "Go back" }: { children?: React.ReactNode }) {
  const router = useRouter();
  return (
    <LuxeButton type="button" variant="outline" onClick={() => (window.history.length > 1 ? router.back() : router.push("/"))}>
      {children}
    </LuxeButton>
  );
}

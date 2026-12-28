import type { Metadata } from "next";
import { GoBackButton } from "@/components/shared/error-actions";
import { ErrorView } from "@/components/shared/error-view";
import { LuxeLink } from "@/components/shared/luxe-button";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <ErrorView
      layout="page"
      status={404}
      actions={
        <>
          <LuxeLink href="/">Go to homepage</LuxeLink>
          <GoBackButton />
        </>
      }
    />
  );
}

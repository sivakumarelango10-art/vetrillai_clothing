import type { Metadata } from "next";
import { GoBackButton } from "@/components/shared/error-actions";
import { ErrorView } from "@/components/shared/error-view";
import { LuxeLink } from "@/components/shared/luxe-button";

export const metadata: Metadata = { title: "Access restricted" };

export default function Forbidden() {
  return (
    <ErrorView
      layout="page"
      status={403}
      actions={
        <>
          <LuxeLink href="/">Go to homepage</LuxeLink>
          <GoBackButton>Return to previous page</GoBackButton>
        </>
      }
    />
  );
}

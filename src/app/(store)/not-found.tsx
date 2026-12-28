import { GoBackButton } from "@/components/shared/error-actions";
import { ErrorView } from "@/components/shared/error-view";
import { LuxeLink } from "@/components/shared/luxe-button";

/** A product, collection, page or order that doesn't exist: the store's header and search stay in reach. */
export default function StoreNotFound() {
  return (
    <ErrorView
      status={404}
      actions={
        <>
          <LuxeLink href="/shop">Shop the collection</LuxeLink>
          <GoBackButton />
        </>
      }
    />
  );
}

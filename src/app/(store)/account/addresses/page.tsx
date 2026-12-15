import type { Metadata } from "next";
import { AddressBook } from "@/components/account/account-views";
import { getSavedAddresses } from "@/services/commerce";

export const metadata: Metadata = { title: "Saved Addresses", robots: { index: false } };

export default async function AddressesPage() {
  const addresses = await getSavedAddresses();
  return (
    <div>
      <h2 className="mb-6 font-display text-3xl">Saved addresses</h2>
      <AddressBook initial={addresses} />
    </div>
  );
}

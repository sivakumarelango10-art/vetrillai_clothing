import type { Metadata } from "next";
import { AddressBook } from "@/components/account/account-views";
import { myAddresses } from "@/server/account";
import { requireUserPage } from "@/server/session";

export const metadata: Metadata = { title: "Saved Addresses", robots: { index: false } };

export default async function AddressesPage() {
  const user = await requireUserPage("/account/addresses");
  return (
    <div>
      <h2 className="mb-6 font-display text-3xl">Saved addresses</h2>
      <AddressBook initial={await myAddresses(user.id)} />
    </div>
  );
}

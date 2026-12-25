import type { Metadata } from "next";
import { AccountSettings } from "@/components/account/account-views";
import { myPreferences } from "@/server/account";
import { requireUserPage } from "@/server/session";

export const metadata: Metadata = { title: "Account Settings", robots: { index: false } };

export default async function SettingsPage() {
  const user = await requireUserPage("/account/settings");
  return (
    <div>
      <h2 className="mb-6 font-display text-3xl">Settings</h2>
      <AccountSettings user={user} preferences={await myPreferences(user.id)} />
    </div>
  );
}

import type { Metadata } from "next";
import { AccountSettings } from "@/components/account/account-views";

export const metadata: Metadata = { title: "Account Settings", robots: { index: false } };

export default function SettingsPage() {
  return (
    <div>
      <h2 className="mb-6 font-display text-3xl">Settings</h2>
      <AccountSettings />
    </div>
  );
}

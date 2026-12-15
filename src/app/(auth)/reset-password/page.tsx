import type { Metadata } from "next";
import { ResetPasswordForm } from "@/components/account/auth-forms";

export const metadata: Metadata = { title: "Choose a New Password", robots: { index: false } };

export default function Page() {
  return <ResetPasswordForm />;
}

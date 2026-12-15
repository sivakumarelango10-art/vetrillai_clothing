import type { Metadata } from "next";
import { ForgotPasswordForm } from "@/components/account/auth-forms";

export const metadata: Metadata = { title: "Reset Password", robots: { index: false } };

export default function Page() {
  return <ForgotPasswordForm />;
}

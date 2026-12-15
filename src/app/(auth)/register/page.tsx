import type { Metadata } from "next";
import { RegisterForm } from "@/components/account/auth-forms";

export const metadata: Metadata = { title: "Create Account", robots: { index: false } };

export default function Page() {
  return <RegisterForm />;
}

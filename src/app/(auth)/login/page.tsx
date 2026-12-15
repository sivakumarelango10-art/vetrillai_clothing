import type { Metadata } from "next";
import { LoginForm } from "@/components/account/auth-forms";

export const metadata: Metadata = { title: "Sign In", robots: { index: false } };

export default function Page() {
  return <LoginForm />;
}

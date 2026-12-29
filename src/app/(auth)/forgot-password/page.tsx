import type { Metadata } from "next";
import { ForgotPasswordForm } from "@/components/account/auth-forms";

export const metadata: Metadata = { title: "Reset Password", robots: { index: false } };

export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string | string[] }> }) {
  // Read here and not in the form, so the form is there before the scripts are.
  const { next } = await searchParams;
  return <ForgotPasswordForm next={typeof next === "string" ? next : ""} />;
}

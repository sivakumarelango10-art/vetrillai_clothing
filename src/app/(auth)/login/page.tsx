import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/account/auth-forms";
import { landingPath } from "@/lib/safe-path";
import { getUser } from "@/server/session";

export const metadata: Metadata = { title: "Sign In", robots: { index: false } };

export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string | string[] }> }) {
  const { next } = await searchParams;
  const user = await getUser();
  if (user) redirect(landingPath(user.role, Array.isArray(next) ? next[0] : next));
  return <LoginForm />;
}

import type { Metadata } from "next";
import { Suspense } from "react";
import { authConfigured } from "@/cms/auth/session";
import { AdminLoginForm } from "@/components/admin/login-form";

export const metadata: Metadata = { title: "Sign in" };

export default function AdminLoginPage() {
  return (
    <main className="grid min-h-dvh place-items-center bg-[#F7F7F7] px-4 py-10">
      <div className="w-full max-w-[400px]">
        <div className="mb-8 text-center">
          <p className="text-[11px] font-semibold tracking-[0.2em] text-[#666] uppercase">Vetrillai</p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-[#111]">Admin sign in</h1>
          <p className="mt-1 text-sm text-[#666]">Manage products, content and the storefront design.</p>
        </div>
        <div className="rounded-2xl border border-[#EAEAEA] bg-white p-6 shadow-[0_1px_2px_rgba(0,0,0,0.04)] sm:p-8">
          <Suspense>
            <AdminLoginForm configured={authConfigured()} />
          </Suspense>
        </div>
        <p className="mt-6 text-center text-xs text-[#999]">Access is restricted to store administrators.</p>
      </div>
    </main>
  );
}

import { ArrowLeft } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { Logo } from "@/components/layout/logo";
import { AuthVisual } from "@/components/account/auth-visual";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <AuthVisual />
      <div className="flex flex-col">
        <div className="flex items-center justify-between px-6 py-6 sm:px-10">
          <Link href="/" className="eyebrow inline-flex items-center gap-2 text-ink/70 hover:text-ink">
            <ArrowLeft className="size-3.5" /> Back to store
          </Link>
          <Logo className="h-6 lg:hidden" />
        </div>
        <main className="flex flex-1 items-center justify-center px-6 pb-16 sm:px-10">
          <div className="w-full max-w-md">{children}</div>
        </main>
        <div className="relative h-40 overflow-hidden lg:hidden">
          <Image src="/assets/banners/banner-rose-linen.webp" alt="" fill sizes="100vw" className="object-cover opacity-90" />
        </div>
      </div>
    </div>
  );
}

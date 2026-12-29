import { ArrowLeft, Lock } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { getContent } from "@/cms/content";
import { AuthTabs } from "@/components/account/auth-tabs";
import { AuthVisual } from "@/components/account/auth-visual";
import { SITE } from "@/constants/site";

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  const { whatsapp } = (await getContent()).settings.store;
  return (
    <div className="grid min-h-dvh bg-ivory lg:grid-cols-[1.05fr_1fr]">
      <AuthVisual />
      <div className="flex min-w-0 flex-col">
        <header className="flex h-16 items-center px-4 sm:px-10">
          <Link href="/" className="-ml-2 inline-flex h-11 items-center gap-2 rounded-full px-2 text-[13px] font-medium text-ink/70 transition-colors hover:text-ink">
            <ArrowLeft className="size-4" /> Back to store
          </Link>
        </header>

        <main className="flex flex-1 justify-center px-5 pt-2 pb-10 sm:px-10 sm:pt-6 lg:items-center lg:pt-0">
          <div className="w-full max-w-[420px]">
            <Link href="/" aria-label={`${SITE.name} home`} className="mx-auto mb-8 flex w-fit flex-col items-center gap-3">
              <span className="relative size-14 overflow-hidden rounded-full bg-[#f2e8dc] ring-1 ring-ink/8">
                <Image src={SITE.logo.leaf} alt="" fill sizes="56px" className="object-cover" preload />
              </span>
              <Image src={SITE.logo.wordmark} alt={SITE.name} width={856} height={200} className="h-9 w-auto" preload />
            </Link>
            {/* Separate boundaries: the tabs read the address bar, which must not hold back a static form. */}
            <Suspense fallback={null}>
              <AuthTabs />
            </Suspense>
            <Suspense fallback={<div className="skeleton-shimmer h-[420px]" />}>{children}</Suspense>
          </div>
        </main>

        <footer className="flex flex-wrap items-center justify-center gap-x-3 border-t border-ink/8 px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] text-[12px] text-taupe">
          <span className="inline-flex items-center gap-1.5">
            <Lock className="size-3.5" /> Secure, encrypted sign-in
          </span>
          <Link href="/privacy-policy" className="inline-flex min-h-11 min-w-11 items-center justify-center hover:text-ink">Privacy</Link>
          <Link href="/terms" className="inline-flex min-h-11 min-w-11 items-center justify-center hover:text-ink">Terms</Link>
          <a href={whatsapp} target="_blank" rel="noreferrer" className="inline-flex min-h-11 min-w-11 items-center justify-center hover:text-ink">Help</a>
        </footer>
      </div>
    </div>
  );
}

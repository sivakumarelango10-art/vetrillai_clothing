import Image from "next/image";
import Link from "next/link";
import { LuxeLink } from "@/components/shared/luxe-button";
import { NotFoundArt } from "@/components/shared/not-found-art";
import { SITE } from "@/constants/site";

export default function NotFound() {
  return (
    <main className="relative flex min-h-dvh flex-col items-center justify-center overflow-hidden bg-ivory px-6 py-20 text-center">
      <Link href="/" aria-label="Vetrillai home" className="absolute top-5 inline-flex min-h-11 items-center px-2">
        <Image src={SITE.logo.wordmarkText} alt={SITE.name} width={856} height={134} className="h-7 w-auto" />
      </Link>
      <NotFoundArt />
      <p className="eyebrow mt-4 text-olive">Page not found</p>
      <h1 className="display-md mt-4 max-w-xl">This page has wandered off the loom.</h1>
      <p className="mt-4 max-w-md text-sm text-taupe">The link may be broken or the piece may have sold out. Let&apos;s get you back to something beautiful.</p>
      <div className="mt-10 flex flex-wrap justify-center gap-3">
        <LuxeLink href="/">Back to home</LuxeLink>
        <LuxeLink href="/shop" variant="outline">Shop the collection</LuxeLink>
      </div>
    </main>
  );
}

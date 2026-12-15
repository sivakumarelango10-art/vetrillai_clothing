import Image from "next/image";
import Link from "next/link";
import { SITE } from "@/constants/site";
import { cn } from "@/lib/utils";

/** Official Vetrillai wordmark, extracted from the supplied logo artwork. */
export function Logo({ className, tone = "olive", withTagline = false, priority = false }: { className?: string; tone?: "olive" | "light"; withTagline?: boolean; priority?: boolean }) {
  const src = withTagline
    ? tone === "light" ? SITE.logo.wordmarkLight : SITE.logo.wordmark
    : tone === "light" ? SITE.logo.wordmarkTextLight : SITE.logo.wordmarkText;
  return (
    <Link href="/" aria-label={`${SITE.name} — home`} className={cn("inline-flex shrink-0 items-center", className)}>
      <Image
        src={src}
        alt={SITE.name}
        width={withTagline ? 856 : 856}
        height={withTagline ? 200 : 134}
        priority={priority}
        className="h-full w-auto"
        sizes="220px"
      />
    </Link>
  );
}

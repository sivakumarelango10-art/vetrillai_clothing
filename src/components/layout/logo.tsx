import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/utils";

/**
 * Brand logo from the CMS (Header & Navigation). `width` is the display width in px;
 * height follows the image's aspect ratio. The link keeps a 44px tap height.
 */
export function Logo({ src, alt, width, className, priority = false }: { src: string; alt: string; width: number; className?: string; priority?: boolean }) {
  return (
    <Link href="/" aria-label={`${alt} — home`} className={cn("inline-flex min-h-11 shrink-0 items-center", className)}>
      <Image src={src} alt={alt} width={width * 2} height={Math.round(width * 2 * 0.16)} priority={priority} sizes={`${width}px`} className="h-auto max-w-[48vw] object-contain" style={{ width }} unoptimized={src.endsWith(".svg")} />
    </Link>
  );
}

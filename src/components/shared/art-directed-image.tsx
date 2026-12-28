import { getImageProps } from "next/image";
import { cn } from "@/lib/utils";

/**
 * Portrait photo on phones, landscape banner from `breakpoint` up — via <picture>,
 * so each device downloads exactly one image (unlike two CSS-hidden <Image>s).
 * Fills its positioned parent like `<Image fill />`.
 */
export function ArtDirectedImage({
  mobile,
  desktop,
  alt,
  priority = false,
  breakpoint = 768,
  className,
  mobilePosition = "50% 25%",
  desktopPosition = "50% 35%",
}: {
  mobile: string;
  desktop: string;
  alt: string;
  priority?: boolean;
  breakpoint?: number;
  className?: string;
  mobilePosition?: string;
  desktopPosition?: string;
}) {
  const common = { alt, sizes: "100vw", preload: priority, fetchPriority: priority ? ("high" as const) : undefined };
  const {
    props: { srcSet: desktopSet },
  } = getImageProps({ ...common, src: desktop, width: 1920, height: 1080, quality: 75 });
  const {
    props: { srcSet: mobileSet, ...rest },
  } = getImageProps({ ...common, src: mobile, width: 1200, height: 1600, quality: 75 });

  return (
    <picture className="absolute inset-0 block">
      <source media={`(min-width: ${breakpoint}px)`} srcSet={desktopSet} sizes="100vw" />
      <img
        {...rest}
        srcSet={mobileSet}
        alt={alt}
        className={cn("absolute inset-0 h-full w-full object-cover", className)}
        style={{ objectPosition: `var(--ad-pos, ${mobilePosition})`, ["--ad-pos-desktop" as string]: desktopPosition }}
        data-art-directed=""
      />
    </picture>
  );
}

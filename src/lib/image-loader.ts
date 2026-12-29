"use client";

import SIZES from "./image-sizes.json";

/*
 * Every photo has ready-made sizes, so nothing is resized while a visitor waits:
 *   /assets/<name>.<ext>        → /sized/<width>/<name>.webp   (scripts/generate-placeholders.mjs)
 *   …/<upload id>/full.webp     → …/<upload id>/<width>.webp   (src/cms/images.ts)
 * Anything else, and the largest size, is served as it is.
 */
export default function imageLoader({ src, width }: { src: string; width: number; quality?: number }) {
  if (width >= SIZES.full) return src;
  const own = /^\/assets\/(.+)\.(?:webp|png|jpe?g)$/.exec(src);
  if (own) return `/sized/${width}/${own[1]}.webp`;
  return src.endsWith("/full.webp") ? `${src.slice(0, -"full.webp".length)}${width}.webp` : src;
}

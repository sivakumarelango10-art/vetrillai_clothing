import "server-only";
import sharp from "sharp";
import SIZES from "@/lib/image-sizes.json";

export const IMAGE_WIDTHS = [...SIZES.small, ...SIZES.large];

export interface PreparedImage {
  /** The largest version, at most 1920 px wide. */
  bytes: Buffer;
  width: number;
  height: number;
  sizes: { width: number; bytes: Buffer }[];
}

/**
 * Turns an uploaded photo into the sizes the site shows. It is stored upright, and what a phone hides
 * in the file (where and when the photo was taken) is left out, because every file can be downloaded.
 */
export async function prepareImage(bytes: Buffer): Promise<PreparedImage> {
  const { data, info } = await sharp(bytes)
    .rotate()
    .resize({ width: SIZES.full, height: SIZES.full * 2, fit: "inside", withoutEnlargement: true })
    .toColourspace("srgb")
    .raw()
    .toBuffer({ resolveWithObject: true });
  const encode = (width: number | undefined, quality: number) =>
    sharp(data, { raw: { width: info.width, height: info.height, channels: info.channels } })
      .resize({ width, withoutEnlargement: true })
      .webp({ quality })
      .toBuffer();
  const [full, ...sizes] = await Promise.all([encode(undefined, 82), ...IMAGE_WIDTHS.map((w) => encode(w, 76))]);
  return { bytes: full, width: info.width, height: info.height, sizes: sizes.map((b, i) => ({ width: IMAGE_WIDTHS[i], bytes: b })) };
}

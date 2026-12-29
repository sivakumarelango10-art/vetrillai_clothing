import "server-only";
import { BUILT_IN_ASSETS } from "@/data/asset-manifest";
import SIZES from "@/lib/image-sizes.json";
import { MEDIA_CATEGORIES, type MediaAsset, type MediaCategory, type MediaUpload } from "./repository/types";

/* Upload rules and built-in asset catalogue. */

export const IMAGE_TYPES: Record<string, string> = { jpeg: "image/jpeg", png: "image/png", webp: "image/webp", avif: "image/avif", gif: "image/gif" };
export const VIDEO_TYPES = ["video/mp4", "video/webm"];
const EXTENSIONS: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/avif": "avif", "image/gif": "gif", "video/mp4": "mp4", "video/webm": "webm" };
/** Stored extension comes from the detected type, never from the uploaded file name. */
export function extensionFor(mime: string) {
  const ext = EXTENSIONS[mime];
  if (!ext) throw new Error(`Unsupported media type ${mime}`);
  return ext;
}
/** Where a file is stored. A photo with sizes is <base>/full.webp next to <base>/<width>.webp; image-loader.ts relies on that. */
export const mediaKey = (base: string, upload: Pick<MediaUpload, "mime" | "sizes">) => (upload.sizes.length ? `${base}/full.webp` : `${base}.${extensionFor(upload.mime)}`);
export const sizeKey = (key: string, width: number) => key.replace(/full\.webp$/, `${width}.webp`);
export const allKeys = (key: string) => (key.endsWith("/full.webp") ? [key, ...[...SIZES.small, ...SIZES.large].map((w) => sizeKey(key, w))] : [key]);

export const MAX_IMAGE_BYTES = 12 * 1024 * 1024;
export const MAX_VIDEO_BYTES = 60 * 1024 * 1024;

export function isCategory(v: unknown): v is MediaCategory {
  return typeof v === "string" && (MEDIA_CATEGORIES as readonly string[]).includes(v);
}

function categoryFor(src: string): MediaCategory {
  if (src.includes("/logo/")) return "logos";
  if (src.includes("/products/")) return "products";
  if (src.includes("/banners/")) return "banners";
  if (src.includes("/collections/")) return "collections";
  if (src.includes("/campaigns/")) return "campaigns";
  return "other";
}

/** Brand and product photography shipped with the site — selectable, never deletable. */
export const BUILT_IN_MEDIA: MediaAsset[] = BUILT_IN_ASSETS.map((a) => {
  const file = a.src.split("/").pop() ?? a.src;
  const folder = a.src.split("/").slice(-2, -1)[0] ?? "";
  return {
    id: `builtin:${a.src}`,
    url: a.src,
    path: a.src,
    name: file.replace(/\.[^.]+$/, ""),
    alt: "",
    category: categoryFor(a.src),
    folder: folder === "logo" ? "" : folder,
    mime: file.endsWith(".png") ? "image/png" : "image/webp",
    size: a.size,
    width: a.width,
    height: a.height,
    createdAt: "2026-12-15T00:00:00.000Z",
    createdBy: "Built-in",
    builtIn: true,
  };
});

/** Detect the real file type from its first bytes (never trust the browser's MIME). */
export function sniffType(bytes: Buffer): string | null {
  const hex = bytes.subarray(0, 16).toString("hex");
  if (hex.startsWith("ffd8ff")) return "image/jpeg";
  if (hex.startsWith("89504e47")) return "image/png";
  if (hex.startsWith("47494638")) return "image/gif";
  if (bytes.subarray(0, 4).toString() === "RIFF" && bytes.subarray(8, 12).toString() === "WEBP") return "image/webp";
  const box = bytes.subarray(4, 12).toString();
  if (box === "ftypavif" || box === "ftypavis") return "image/avif";
  // HEIC/HEIF photos share the MP4 container but browsers can't show them.
  if (/^ftyp(isom|iso[2-9]|mp4[12]|avc1|M4V |mmp4|dash|MSNV)/.test(box)) return "video/mp4";
  if (hex.startsWith("1a45dfa3")) return "video/webm";
  return null;
}

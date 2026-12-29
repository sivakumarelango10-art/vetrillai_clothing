import { existsSync, readdirSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { prepareImage } from "@/cms/images";
import { allKeys, mediaKey } from "@/cms/media";
import { uploadsIn, withoutFiles } from "@/cms/media-usage";
import { BUILT_IN_ASSETS } from "@/data/asset-manifest";
import imageLoader from "@/lib/image-loader";
import SIZES from "@/lib/image-sizes.json";

const UPLOADED = "https://db.example/storage/v1/object/public/media/products/a/full.webp";
const OTHER = "https://db.example/storage/v1/object/public/media/products/b/full.webp";

describe("ready-made photo sizes", () => {
  it("exist for every photo that ships with the site", () => {
    const missing = BUILT_IN_ASSETS.flatMap((a) => [...SIZES.small, ...SIZES.large, SIZES.full].map((width) => imageLoader({ src: a.src, width }))).filter((f) => !existsSync(path.join("public", f)));
    expect(missing).toEqual([]);
    const listed = new Set(BUILT_IN_ASSETS.map((a) => a.src));
    const files = readdirSync("public/assets", { recursive: true, encoding: "utf8" }).filter((f) => /\.(webp|png|jpe?g)$/.test(f)).map((f) => `/assets/${f.replaceAll("\\", "/")}`);
    expect(files.filter((f) => !listed.has(f))).toEqual([]);
  });

  it("the page asks for the names the server stores", () => {
    const key = mediaKey("products/a", { mime: "image/webp", sizes: [{ width: 96, bytes: Buffer.alloc(1) }] });
    const asked = [...SIZES.small, ...SIZES.large, SIZES.full].map((width) => imageLoader({ src: `https://x.example/${key}`, width }).replace("https://x.example/", ""));
    expect(asked.sort()).toEqual(allKeys(key).sort());
  });

  it("other files are left as they are", () => {
    for (const src of ["/uploads/homepage/moving.gif", "https://db.example/storage/v1/object/public/media/products/old.jpg"]) expect(imageLoader({ src, width: 256 })).toBe(src);
    expect(allKeys("homepage/clip.mp4")).toEqual(["homepage/clip.mp4"]);
  });
});

describe("an uploaded photo", () => {
  it("is turned upright, made smaller, and loses its hidden details", async () => {
    // Taken sideways: stored 3000 × 2000 with the note "rotate by 90°".
    const phone = await sharp({ create: { width: 3000, height: 2000, channels: 3, background: "#a33" } }).jpeg().withExif({ IFD0: { Copyright: "secret place" } }).withMetadata({ orientation: 6 }).toBuffer();
    const p = await prepareImage(phone);
    expect([p.width, p.height]).toEqual([1920, 2880]);
    const meta = await sharp(p.bytes).metadata();
    expect([meta.format, meta.width, meta.height, meta.exif]).toEqual(["webp", 1920, 2880, undefined]);
    expect(await Promise.all(p.sizes.map(async (s) => (await sharp(s.bytes).metadata()).width))).toEqual([96, 256, 480, 750, 1080]);
  });

  it("keeps transparency, and a small one is not blown up", async () => {
    const p = await prepareImage(await sharp({ create: { width: 200, height: 100, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).png().toBuffer());
    expect([p.width, p.height]).toEqual([200, 100]);
    expect((await sharp(p.bytes).metadata()).hasAlpha).toBe(true);
    expect((await sharp(p.sizes.at(-1)!.bytes).metadata()).width).toBe(200);
  });

  it("refuses what is not a picture", async () => {
    await expect(prepareImage(Buffer.from("not a photo"))).rejects.toThrow();
  });
});

describe("which files a document uses", () => {
  const doc = { products: [{ name: "Kurti", images: [{ src: UPLOADED, alt: "a" }, { src: "/assets/products/x.webp", alt: "" }] }], hero: { desktopImage: OTHER, items: ["/uploads/homepage/c.gif"] }, count: 3, none: null };

  it("finds uploads anywhere, and only uploads", () => {
    expect([...uploadsIn(doc)].sort()).toEqual(["/uploads/homepage/c.gif", OTHER, UPLOADED].sort());
    expect(uploadsIn(undefined, null).size).toBe(0);
  });

  it("takes deleted files out without touching the rest", () => {
    const clean = withoutFiles(doc, new Set([UPLOADED, OTHER]));
    expect(clean).toEqual({ ...doc, products: [{ name: "Kurti", images: [{ src: "/assets/products/x.webp", alt: "" }] }], hero: { desktopImage: "", items: ["/uploads/homepage/c.gif"] } });
    expect(withoutFiles(doc, new Set())).toBe(doc);
  });
});

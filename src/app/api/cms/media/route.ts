import { prepareImage, type PreparedImage } from "@/cms/images";
import { IMAGE_TYPES, MAX_IMAGE_BYTES, MAX_VIDEO_BYTES, VIDEO_TYPES, isCategory, sniffType } from "@/cms/media";
import { getRepository, type MediaAsset, type MediaUpload } from "@/cms/repository";
import type { ErrorStatus } from "@/lib/errors";
import { apiError, apiFailure, notAllowed } from "@/server/http";
import { rateLimit } from "@/server/rate-limit";
import { requireAdmin } from "@/server/session";

/*
 * Media uploads (multipart/form-data: category, folder, files[]).
 * A route handler rather than a server action so files aren't limited to the
 * server-action body size. The session is checked before the body is read.
 */

const MAX_REQUEST_BYTES = 100 * 1024 * 1024;
const MAX_FILES = 20;

const fail = (message: string, status: ErrorStatus | 411) => apiError(status, message);

export const GET = notAllowed("POST");
export const PUT = GET;
export const PATCH = GET;
export const DELETE = GET;

export async function POST(request: Request) {
  try {
    const user = await requireAdmin();
    // The session cookie is SameSite=Lax; also refuse anything another site posts.
    const origin = request.headers.get("origin");
    if (origin && new URL(origin).host !== request.headers.get("host")) return fail("Cross-site uploads are not allowed.", 403);
    await rateLimit("upload", user.id);
    const length = Number(request.headers.get("content-length"));
    if (!length) return fail("The upload is missing its size.", 411);
    if (length > MAX_REQUEST_BYTES) return fail("Upload less than 100 MB at a time.", 413);

    const repo = getRepository();
    if (!repo.writable) return fail("This deployment is read-only. Connect Supabase to upload files.", 409);

    const form = await request.formData();
    const category = form.get("category");
    const folder = String(form.get("folder") ?? "").trim().slice(0, 60);
    if (!isCategory(category)) return fail("Choose a category for the upload.", 400);
    const files = form.getAll("files").filter((f): f is File => f instanceof File && f.size > 0);
    if (!files.length) return fail("Choose at least one file.", 400);
    if (files.length > MAX_FILES) return fail(`Upload up to ${MAX_FILES} files at a time.`, 400);

    // Check every file first so a bad one doesn't leave half an upload behind.
    const uploads: MediaUpload[] = [];
    for (const file of files) {
      const bytes = Buffer.from(await file.arrayBuffer());
      const mime = sniffType(bytes);
      const isImage = !!mime && Object.values(IMAGE_TYPES).includes(mime);
      const isVideo = !!mime && VIDEO_TYPES.includes(mime);
      if (!mime || (!isImage && !isVideo)) return fail(`${file.name}: only JPG, PNG, WebP, AVIF, GIF, MP4 or WebM files are allowed.`, 415);
      if (isImage && bytes.length > MAX_IMAGE_BYTES) return fail(`${file.name}: images must be under 12 MB.`, 413);
      if (isVideo && bytes.length > MAX_VIDEO_BYTES) return fail(`${file.name}: videos must be under 60 MB.`, 413);
      let photo: PreparedImage | null = null;
      // A GIF may move, so it stays as it is.
      if (isImage && mime !== IMAGE_TYPES.gif) {
        try {
          photo = await prepareImage(bytes);
        } catch (e) {
          console.warn("[cms] rejected unreadable image", file.name, e);
          return fail(`${file.name}: the image could not be read.`, 422);
        }
      }
      uploads.push({ fileName: file.name.slice(0, 160), mime: photo ? IMAGE_TYPES.webp : mime, bytes: photo?.bytes ?? bytes, width: photo?.width ?? 0, height: photo?.height ?? 0, sizes: photo?.sizes ?? [], category, folder, alt: "" });
    }

    const created: MediaAsset[] = [];
    // Three at a time: much faster than one by one, without flooding the file store.
    for (let i = 0; i < uploads.length; i += 3) created.push(...(await Promise.all(uploads.slice(i, i + 3).map((u) => repo.uploadMedia(u, user.email)))));
    await repo.audit({ actor: user.email, actorId: user.id, action: "media.upload", detail: created.map((a) => a.url).join(", ").slice(0, 2000) });
    return Response.json({ assets: created });
  } catch (e) {
    return apiFailure("/api/cms/media", e);
  }
}

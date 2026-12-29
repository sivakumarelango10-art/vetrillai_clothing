"use server";

import { updateTag } from "next/cache";
import { after } from "next/server";
import { adminGate } from "@/server/admin-gate";
import { dbConfigured, serverDb } from "@/server/db";
import { logError } from "@/server/log";
import { failed } from "@/server/result";
import { hiddenFor } from "@/server/session";
import type { ActionResult, CurrentUser } from "@/types";
import { deleteUnused } from "./cleanup";
import { CMS_TAG, INVENTORY_TAG, parseStoredContent } from "./content";
import { keepHidden } from "./hidden";
import { isCategory } from "./media";
import { uploadsIn, withoutFiles } from "./media-usage";
import { getRepository, type MediaAsset } from "./repository";
import type { SiteContent, VersionSummary } from "./schema";
import { buildSeedContent } from "./seed";
import { snapshot, type EditorSnapshot } from "./snapshot";
import { validateContent } from "./validate";

/* Website editor actions. Each one checks the administrator role itself. */

/** `next` as this person may save it: parts that belong to a section hidden from them stay as they are in the draft. */
async function allowed(user: CurrentUser, next: SiteContent): Promise<SiteContent> {
  const hidden = await hiddenFor(user);
  if (!hidden.size) return next;
  return keepHidden(next, (await snapshot()).content, hidden);
}

/** Clears the cached pages, then (after the response, when that has taken effect) tells open pages to refresh. */
function goLive() {
  updateTag(CMS_TAG);
  updateTag(INVENTORY_TAG);
  if (!dbConfigured()) return;
  after(async () => {
    const { error } = await serverDb().rpc("announce_content");
    if (error) await logError({ source: "cms", route: "announce_content", status: 502, code: "BAD_GATEWAY", error: error.message });
  });
}

/** After the answer: deletes files that were in these documents and are no longer in the draft or on the live site. */
function tidyFiles(user: CurrentUser, ...before: unknown[]) {
  const files = uploadsIn(...before);
  if (!files.size) return;
  after(async () => {
    try {
      await deleteUnused(files, user);
    } catch (e) {
      // The change itself is saved; the files stay listed as unused in Media.
      await logError({ source: "cms", route: "tidyFiles", status: 502, code: "BAD_GATEWAY", error: e });
    }
  });
}

/* ------------------------------------------------------------------ */
/* Drafts, publishing and versions                                     */
/* ------------------------------------------------------------------ */

export async function saveDraftAction(content: unknown, expectedRevision: number): Promise<ActionResult<EditorSnapshot>> {
  try {
    const user = await adminGate();
    const parsed = validateContent(content);
    if (!parsed.ok) return { ok: false, error: "Some fields need attention before saving.", issues: parsed.issues.slice(0, 20) };
    const repo = getRepository();
    const [next, before] = await Promise.all([allowed(user, parsed.content), repo.getDraft()]);
    // Together with the kept parts it must still be a site that can be saved.
    const check = next === parsed.content ? parsed : validateContent(next);
    if (!check.ok) return { ok: false, error: "Some fields need attention before saving.", issues: check.issues.slice(0, 20) };
    await repo.saveDraft(check.content, user.email, expectedRevision);
    tidyFiles(user, before?.content);
    const [data] = await Promise.all([snapshot(), repo.audit({ actor: user.email, actorId: user.id, action: "draft.save", detail: `revision ${expectedRevision + 1}` })]);
    return { ok: true, data };
  } catch (e) {
    return failed("saveDraft", e, "cms");
  }
}

export async function publishAction(note: string): Promise<ActionResult<{ version: VersionSummary; snapshot: EditorSnapshot }>> {
  try {
    const user = await adminGate();
    const repo = getRepository();
    const [saved, live] = await Promise.all([repo.getDraft(), repo.getPublished()]);
    const draft = saved ?? live;
    // Validate again server-side: never publish a document the storefront can't render.
    const check = validateContent(draft?.content ?? buildSeedContent());
    if (!check.ok) return { ok: false, error: "The draft has invalid content and was not published.", issues: check.issues.slice(0, 20) };
    if (!draft) await repo.saveDraft(check.content, user.email, 0);
    const version = await repo.publish(user.email, String(note ?? "").slice(0, 200), user.id);
    goLive();
    tidyFiles(user, live?.content);
    const [latest] = await Promise.all([snapshot(), repo.audit({ actor: user.email, actorId: user.id, action: "publish", detail: version.note || version.id })]);
    return { ok: true, data: { version, snapshot: latest } };
  } catch (e) {
    return failed("publish", e, "cms");
  }
}

export async function discardDraftAction(): Promise<ActionResult<EditorSnapshot>> {
  try {
    const user = await adminGate();
    const repo = getRepository();
    const [draft, published, hidden] = await Promise.all([repo.getDraft(), repo.getPublished(), hiddenFor(user)]);
    const live = published && parseStoredContent(published.content);
    const kept = draft && parseStoredContent(draft.content);
    // Unpublished work in a hidden section isn't this person's to throw away.
    if (hidden.size && draft && live && kept) await repo.saveDraft(keepHidden(live, kept, hidden), user.email, draft.meta.revision);
    else await repo.discardDraft(user.email);
    await repo.audit({ actor: user.email, actorId: user.id, action: "draft.discard", detail: "" });
    tidyFiles(user, draft?.content);
    return { ok: true, data: await snapshot() };
  } catch (e) {
    return failed("discardDraft", e, "cms");
  }
}

/** Copies a published version into the draft; optionally publishes it straight away. */
export async function restoreVersionAction(id: string, expectedRevision: number, publishNow: boolean): Promise<ActionResult<EditorSnapshot>> {
  try {
    const user = await adminGate("website/versions");
    const repo = getRepository();
    const version = await repo.getVersion(id);
    if (!version) return { ok: false, error: "That version no longer exists." };
    const stored = parseStoredContent(version.content);
    if (!stored) return { ok: false, error: "That version can't be read by this version of the CMS." };
    const [draft, live, media] = await Promise.all([repo.getDraft(), repo.getPublished(), repo.listMedia()]);
    // Photos deleted since then can't come back.
    const gone = uploadsIn(stored);
    media.forEach((m) => gone.delete(m.url));
    const content = await allowed(user, withoutFiles(stored, gone));
    if (gone.size && publishNow && !validateContent(content).ok) return { ok: false, error: "Some photos in this version have been deleted since. Load it into the draft, add new photos, then publish." };
    await repo.saveDraft(content, user.email, expectedRevision);
    await repo.audit({ actor: user.email, actorId: user.id, action: "version.restore", detail: id });
    if (publishNow) {
      await repo.publish(user.email, `Restored ${id}`, user.id);
      goLive();
    }
    tidyFiles(user, draft?.content, live?.content);
    return { ok: true, data: await snapshot() };
  } catch (e) {
    return failed("restoreVersion", e, "cms");
  }
}

/* ------------------------------------------------------------------ */
/* Media library. Choosing and uploading stay open while it is hidden:  */
/* product photos need them.                                           */
/* ------------------------------------------------------------------ */

export async function updateMediaAction(id: string, patch: { name?: string; alt?: string; category?: string; folder?: string }): Promise<ActionResult<MediaAsset>> {
  try {
    await adminGate("website/media");
    if (id.startsWith("builtin:")) return { ok: false, error: "Built-in brand assets can't be renamed." };
    const clean: Partial<Pick<MediaAsset, "name" | "alt" | "category" | "folder">> = {};
    if (typeof patch.name === "string") clean.name = patch.name.trim().slice(0, 120) || "Untitled";
    if (typeof patch.alt === "string") clean.alt = patch.alt.slice(0, 200);
    if (typeof patch.folder === "string") clean.folder = patch.folder.trim().slice(0, 60);
    if (patch.category !== undefined) {
      if (!isCategory(patch.category)) return { ok: false, error: "Unknown category." };
      clean.category = patch.category;
    }
    return { ok: true, data: await getRepository().updateMedia(id, clean) };
  } catch (e) {
    return failed("updateMedia", e, "cms");
  }
}

export async function deleteMediaAction(id: string): Promise<ActionResult> {
  try {
    const user = await adminGate("website/media");
    if (id.startsWith("builtin:")) return { ok: false, error: "Built-in brand and product assets can't be deleted." };
    const repo = getRepository();
    const asset = await repo.getMedia(id);
    if (!asset) return { ok: false, error: "Asset not found." };
    if ((await deleteUnused([asset.url], user)).length) return { ok: true, data: undefined };
    const [draft, published] = await Promise.all([repo.getDraft(), repo.getPublished()]);
    const places = [uploadsIn(published?.content).has(asset.url) && "on the live site", uploadsIn(draft?.content).has(asset.url) && "in the draft"].filter(Boolean);
    return { ok: false, error: `“${asset.name}” is still used ${places.join(" and ") || "in an order"}, so it was kept.` };
  } catch (e) {
    return failed("deleteMedia", e, "cms");
  }
}

/** For photos taken out of a form again. Whatever the draft, the live site or an order uses is kept, whoever asks. */
export async function dropUploadsAction(urls: string[]): Promise<ActionResult<string[]>> {
  try {
    const user = await adminGate();
    return { ok: true, data: await deleteUnused(urls.slice(0, 200).map(String), user) };
  } catch (e) {
    return failed("dropUploads", e, "cms");
  }
}

"use server";

import { updateTag } from "next/cache";
import { after } from "next/server";
import { dbConfigured, serverDb } from "@/server/db";
import { logError } from "@/server/log";
import { rateLimit } from "@/server/rate-limit";
import { failed } from "@/server/result";
import { hiddenFor, requireAdmin } from "@/server/session";
import type { AdminSection } from "@/lib/admin-sections";
import type { ActionResult, CurrentUser } from "@/types";
import { CMS_TAG, INVENTORY_TAG, parseStoredContent } from "./content";
import { keepHidden } from "./hidden";
import { BUILT_IN_MEDIA, isCategory } from "./media";
import { getRepository, type MediaAsset } from "./repository";
import type { SiteContent, VersionSummary } from "./schema";
import { buildSeedContent } from "./seed";
import { snapshot, type EditorSnapshot } from "./snapshot";
import { validateContent } from "./validate";

/* Website editor actions. Each one checks the administrator role itself. */

async function admin(section?: AdminSection) {
  const user = await requireAdmin(section);
  await rateLimit("admin", user.id);
  return user;
}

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

/* ------------------------------------------------------------------ */
/* Drafts, publishing and versions                                     */
/* ------------------------------------------------------------------ */

export async function saveDraftAction(content: unknown, expectedRevision: number): Promise<ActionResult<EditorSnapshot>> {
  try {
    const user = await admin();
    const parsed = validateContent(content);
    if (!parsed.ok) return { ok: false, error: "Some fields need attention before saving.", issues: parsed.issues.slice(0, 20) };
    const next = await allowed(user, parsed.content);
    // Together with the kept parts it must still be a site that can be saved.
    const check = next === parsed.content ? parsed : validateContent(next);
    if (!check.ok) return { ok: false, error: "Some fields need attention before saving.", issues: check.issues.slice(0, 20) };
    const repo = getRepository();
    await repo.saveDraft(check.content, user.email, expectedRevision);
    await repo.audit({ actor: user.email, actorId: user.id, action: "draft.save", detail: `revision ${expectedRevision + 1}` });
    return { ok: true, data: await snapshot() };
  } catch (e) {
    return failed("saveDraft", e, "cms");
  }
}

export async function publishAction(note: string): Promise<ActionResult<{ version: VersionSummary; snapshot: EditorSnapshot }>> {
  try {
    const user = await admin();
    const repo = getRepository();
    const draft = (await repo.getDraft()) ?? (await repo.getPublished());
    // Validate again server-side: never publish a document the storefront can't render.
    const check = validateContent(draft?.content ?? buildSeedContent());
    if (!check.ok) return { ok: false, error: "The draft has invalid content and was not published.", issues: check.issues.slice(0, 20) };
    if (!draft) await repo.saveDraft(check.content, user.email, 0);
    const version = await repo.publish(user.email, String(note ?? "").slice(0, 200), user.id);
    await repo.audit({ actor: user.email, actorId: user.id, action: "publish", detail: version.note || version.id });
    goLive();
    return { ok: true, data: { version, snapshot: await snapshot() } };
  } catch (e) {
    return failed("publish", e, "cms");
  }
}

export async function discardDraftAction(): Promise<ActionResult<EditorSnapshot>> {
  try {
    const user = await admin();
    const repo = getRepository();
    const [draft, published, hidden] = await Promise.all([repo.getDraft(), repo.getPublished(), hiddenFor(user)]);
    const live = published && parseStoredContent(published.content);
    const kept = draft && parseStoredContent(draft.content);
    // Unpublished work in a hidden section isn't this person's to throw away.
    if (hidden.size && draft && live && kept) await repo.saveDraft(keepHidden(live, kept, hidden), user.email, draft.meta.revision);
    else await repo.discardDraft(user.email);
    await repo.audit({ actor: user.email, actorId: user.id, action: "draft.discard", detail: "" });
    return { ok: true, data: await snapshot() };
  } catch (e) {
    return failed("discardDraft", e, "cms");
  }
}

export async function listVersionsAction(): Promise<ActionResult<VersionSummary[]>> {
  try {
    await admin("website/versions");
    return { ok: true, data: await getRepository().listVersions() };
  } catch (e) {
    return failed("listVersions", e, "cms");
  }
}

/** Copies a published version into the draft; optionally publishes it straight away. */
export async function restoreVersionAction(id: string, expectedRevision: number, publishNow: boolean): Promise<ActionResult<EditorSnapshot>> {
  try {
    const user = await admin("website/versions");
    const repo = getRepository();
    const version = await repo.getVersion(id);
    if (!version) return { ok: false, error: "That version no longer exists." };
    const content = parseStoredContent(version.content);
    if (!content) return { ok: false, error: "That version can't be read by this version of the CMS." };
    await repo.saveDraft(await allowed(user, content), user.email, expectedRevision);
    await repo.audit({ actor: user.email, actorId: user.id, action: "version.restore", detail: id });
    if (publishNow) {
      await repo.publish(user.email, `Restored ${id}`, user.id);
      goLive();
    }
    return { ok: true, data: await snapshot() };
  } catch (e) {
    return failed("restoreVersion", e, "cms");
  }
}

export async function listAuditAction(): Promise<ActionResult<Awaited<ReturnType<ReturnType<typeof getRepository>["listAudit"]>>>> {
  try {
    await admin("website/versions");
    return { ok: true, data: await getRepository().listAudit(200) };
  } catch (e) {
    return failed("listAudit", e, "cms");
  }
}

/* ------------------------------------------------------------------ */
/* Media library. Choosing and uploading stay open while it is hidden:  */
/* product photos need them.                                           */
/* ------------------------------------------------------------------ */

export async function listMediaAction(): Promise<ActionResult<MediaAsset[]>> {
  try {
    await admin();
    const uploaded = await getRepository().listMedia();
    return { ok: true, data: [...uploaded, ...BUILT_IN_MEDIA] };
  } catch (e) {
    return failed("listMedia", e, "cms");
  }
}

export async function updateMediaAction(id: string, patch: { name?: string; alt?: string; category?: string; folder?: string }): Promise<ActionResult<MediaAsset>> {
  try {
    await admin("website/media");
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

/** Where an asset URL is referenced in the published site and the current draft. */
async function findUsage(url: string) {
  const repo = getRepository();
  const [draft, published] = await Promise.all([repo.getDraft(), repo.getPublished()]);
  const needle = JSON.stringify(url).slice(1, -1);
  return { published: !!published && JSON.stringify(published.content).includes(needle), draft: !!draft && JSON.stringify(draft.content).includes(needle) };
}

export async function mediaUsageAction(id: string): Promise<ActionResult<{ published: boolean; draft: boolean }>> {
  try {
    await admin("website/media");
    const asset = BUILT_IN_MEDIA.find((a) => a.id === id) ?? (await getRepository().getMedia(id));
    if (!asset) return { ok: false, error: "Asset not found." };
    return { ok: true, data: await findUsage(asset.url) };
  } catch (e) {
    return failed("mediaUsage", e, "cms");
  }
}

export async function deleteMediaAction(id: string): Promise<ActionResult> {
  try {
    const user = await admin("website/media");
    if (id.startsWith("builtin:")) return { ok: false, error: "Built-in brand and product assets can't be deleted." };
    const repo = getRepository();
    const asset = await repo.getMedia(id);
    if (!asset) return { ok: false, error: "Asset not found." };
    const usage = await findUsage(asset.url);
    if (usage.published || usage.draft) {
      return { ok: false, error: `“${asset.name}” is still used ${usage.published ? "on the live site" : ""}${usage.published && usage.draft ? " and " : ""}${usage.draft ? "in the draft" : ""}. Replace it first, then delete.` };
    }
    await repo.deleteMedia(id);
    await repo.audit({ actor: user.email, actorId: user.id, action: "media.delete", detail: asset.url });
    return { ok: true, data: undefined };
  } catch (e) {
    return failed("deleteMedia", e, "cms");
  }
}

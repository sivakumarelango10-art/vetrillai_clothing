"use server";

import { updateTag } from "next/cache";
import { cookies, draftMode, headers } from "next/headers";
import { redirect } from "next/navigation";
import { orders as sampleOrders } from "@/data/admin";
import type { Order, OrderStatus } from "@/types";
import { AuthError, requireAdmin } from "./auth/server";
import { SESSION_COOKIE, SESSION_TTL_SECONDS, authConfigured, signSession, verifyCredentials } from "./auth/session";
import { CMS_TAG, parseStoredContent } from "./content";
import { BUILT_IN_MEDIA, isCategory } from "./media";
import { getRepository, RepositoryError, type MediaAsset } from "./repository";
import type { DocumentMeta, SiteContent, VersionSummary } from "./schema";
import { buildSeedContent } from "./seed";
import { validateContent } from "./validate";

export type ActionResult<T = undefined> = { ok: true; data: T } | { ok: false; error: string; issues?: string[] };

function fail(e: unknown): { ok: false; error: string } {
  if (e instanceof AuthError || e instanceof RepositoryError) return { ok: false, error: e.message };
  console.error("[cms] action failed", e);
  return { ok: false, error: "Something went wrong while saving. Nothing was changed." };
}

/* ------------------------------------------------------------------ */
/* Authentication                                                      */
/* ------------------------------------------------------------------ */

const attempts = new Map<string, { count: number; until: number }>();

export async function loginAction(_prev: { error?: string } | undefined, form: FormData): Promise<{ error?: string }> {
  if (!authConfigured()) return { error: "Admin sign-in isn't configured on this server. Set ADMIN_EMAIL, ADMIN_PASSWORD and ADMIN_SESSION_SECRET." };
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const rec = attempts.get(ip);
  if (rec && rec.until > Date.now() && rec.count >= 5) return { error: "Too many attempts. Please wait a few minutes and try again." };

  const email = String(form.get("email") ?? "").slice(0, 200);
  const password = String(form.get("password") ?? "").slice(0, 200);
  const role = await verifyCredentials(email, password);
  if (!role) {
    const next = { count: (rec && rec.until > Date.now() ? rec.count : 0) + 1, until: Date.now() + 10 * 60 * 1000 };
    attempts.set(ip, next);
    await new Promise((r) => setTimeout(r, 400));
    return { error: "Email or password is incorrect." };
  }
  attempts.delete(ip);
  const token = await signSession({ sub: email.trim().toLowerCase(), role });
  (await cookies()).set(SESSION_COOKIE, token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: SESSION_TTL_SECONDS });
  await getRepository().audit({ actor: email, action: "auth.login", detail: role }).catch(() => {});
  const nextPath = String(form.get("next") ?? "/admin");
  redirect(nextPath.startsWith("/admin") && !nextPath.startsWith("//") ? nextPath : "/admin");
}

export async function logoutAction() {
  (await cookies()).delete(SESSION_COOKIE);
  (await draftMode()).disable();
  redirect("/admin/login");
}

/* ------------------------------------------------------------------ */
/* Drafts, publishing and versions                                     */
/* ------------------------------------------------------------------ */

export interface EditorSnapshot {
  content: SiteContent;
  draftMeta: DocumentMeta;
  publishedMeta: DocumentMeta | null;
  hasUnpublishedChanges: boolean;
  storage: { kind: string; writable: boolean; description: string };
}

async function snapshot(): Promise<EditorSnapshot> {
  const repo = getRepository();
  const [draft, published] = await Promise.all([repo.getDraft(), repo.getPublished()]);
  const base = draft ?? published;
  // Never open the editor on defaults when a stored draft is unreadable: saving would overwrite it.
  const content = base ? parseStoredContent(base.content) : buildSeedContent();
  if (!content) throw new RepositoryError("The saved draft can't be read by this version of the CMS. Nothing was changed.", "invalid");
  return {
    content,
    draftMeta: base?.meta ?? { revision: 0, updatedAt: "", updatedBy: "" },
    publishedMeta: published?.meta ?? null,
    hasUnpublishedChanges: !published || JSON.stringify(draft?.content ?? published.content) !== JSON.stringify(published.content),
    storage: { kind: repo.kind, writable: repo.writable, description: repo.description },
  };
}

export async function loadEditorAction(): Promise<ActionResult<EditorSnapshot>> {
  try {
    await requireAdmin();
    return { ok: true, data: await snapshot() };
  } catch (e) {
    return fail(e);
  }
}

export async function saveDraftAction(content: unknown, expectedRevision: number): Promise<ActionResult<EditorSnapshot>> {
  try {
    const session = await requireAdmin();
    const parsed = validateContent(content);
    if (!parsed.ok) return { ok: false, error: "Some fields need attention before saving.", issues: parsed.issues.slice(0, 20) };
    const repo = getRepository();
    await repo.saveDraft(parsed.content, session.sub, expectedRevision);
    await repo.audit({ actor: session.sub, action: "draft.save", detail: `revision ${expectedRevision + 1}` });
    return { ok: true, data: await snapshot() };
  } catch (e) {
    return fail(e);
  }
}

export async function publishAction(note: string): Promise<ActionResult<{ version: VersionSummary; snapshot: EditorSnapshot }>> {
  try {
    const session = await requireAdmin(["owner"]);
    const repo = getRepository();
    const draft = (await repo.getDraft()) ?? (await repo.getPublished());
    // Validate again server-side: never publish a document the storefront can't render.
    const check = validateContent(draft?.content ?? buildSeedContent());
    if (!check.ok) return { ok: false, error: "The draft has invalid content and was not published.", issues: check.issues.slice(0, 20) };
    if (!draft) await repo.saveDraft(check.content, session.sub, 0);
    const version = await repo.publish(session.sub, String(note ?? "").slice(0, 200));
    await repo.audit({ actor: session.sub, action: "publish", detail: version.note || version.id });
    updateTag(CMS_TAG);
    return { ok: true, data: { version, snapshot: await snapshot() } };
  } catch (e) {
    return fail(e);
  }
}

export async function discardDraftAction(): Promise<ActionResult<EditorSnapshot>> {
  try {
    const session = await requireAdmin();
    await getRepository().discardDraft(session.sub);
    await getRepository().audit({ actor: session.sub, action: "draft.discard", detail: "" });
    return { ok: true, data: await snapshot() };
  } catch (e) {
    return fail(e);
  }
}

export async function listVersionsAction(): Promise<ActionResult<VersionSummary[]>> {
  try {
    await requireAdmin();
    return { ok: true, data: await getRepository().listVersions() };
  } catch (e) {
    return fail(e);
  }
}

/** Copies a published version into the draft; optionally publishes it straight away. */
export async function restoreVersionAction(id: string, expectedRevision: number, publishNow: boolean): Promise<ActionResult<EditorSnapshot>> {
  try {
    const session = await requireAdmin(["owner"]);
    const repo = getRepository();
    const version = await repo.getVersion(id);
    if (!version) return { ok: false, error: "That version no longer exists." };
    const content = parseStoredContent(version.content);
    if (!content) return { ok: false, error: "That version can't be read by this version of the CMS." };
    await repo.saveDraft(content, session.sub, expectedRevision);
    await repo.audit({ actor: session.sub, action: "version.restore", detail: id });
    if (publishNow) {
      await repo.publish(session.sub, `Restored ${id}`);
      updateTag(CMS_TAG);
    }
    return { ok: true, data: await snapshot() };
  } catch (e) {
    return fail(e);
  }
}

export async function listAuditAction(): Promise<ActionResult<Awaited<ReturnType<ReturnType<typeof getRepository>["listAudit"]>>>> {
  try {
    await requireAdmin(["owner"]);
    return { ok: true, data: await getRepository().listAudit(200) };
  } catch (e) {
    return fail(e);
  }
}

/* ------------------------------------------------------------------ */
/* Media library                                                       */
/* ------------------------------------------------------------------ */

export async function listMediaAction(): Promise<ActionResult<MediaAsset[]>> {
  try {
    await requireAdmin();
    const uploaded = await getRepository().listMedia();
    return { ok: true, data: [...uploaded, ...BUILT_IN_MEDIA] };
  } catch (e) {
    return fail(e);
  }
}

export async function updateMediaAction(id: string, patch: { name?: string; alt?: string; category?: string; folder?: string }): Promise<ActionResult<MediaAsset>> {
  try {
    await requireAdmin();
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
    return fail(e);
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
    await requireAdmin();
    const asset = (await getRepository().listMedia()).find((a) => a.id === id) ?? BUILT_IN_MEDIA.find((a) => a.id === id);
    if (!asset) return { ok: false, error: "Asset not found." };
    return { ok: true, data: await findUsage(asset.url) };
  } catch (e) {
    return fail(e);
  }
}

export async function deleteMediaAction(id: string): Promise<ActionResult> {
  try {
    const session = await requireAdmin();
    if (id.startsWith("builtin:")) return { ok: false, error: "Built-in brand and product assets can't be deleted." };
    const repo = getRepository();
    const asset = (await repo.listMedia()).find((a) => a.id === id);
    if (!asset) return { ok: false, error: "Asset not found." };
    const usage = await findUsage(asset.url);
    if (usage.published || usage.draft) {
      return { ok: false, error: `“${asset.name}” is still used ${usage.published ? "on the live site" : ""}${usage.published && usage.draft ? " and " : ""}${usage.draft ? "in the draft" : ""}. Replace it first, then delete.` };
    }
    await repo.deleteMedia(id);
    await repo.audit({ actor: session.sub, action: "media.delete", detail: asset.url });
    return { ok: true, data: undefined };
  } catch (e) {
    return fail(e);
  }
}

/* ------------------------------------------------------------------ */
/* Operational data (orders)                                           */
/* ------------------------------------------------------------------ */

/** Orders from storage, or clearly flagged sample orders until checkout writes real ones. */
async function readOrders() {
  const stored = await getRepository().readCollection<Order>("orders");
  return stored ?? sampleOrders;
}

const ORDER_STATUSES: OrderStatus[] = ["pending", "confirmed", "packed", "shipped", "out_for_delivery", "delivered", "cancelled"];

export async function listOrdersAction(): Promise<ActionResult<Order[]>> {
  try {
    await requireAdmin();
    return { ok: true, data: await readOrders() };
  } catch (e) {
    return fail(e);
  }
}

export async function saveOrderStatusAction(orderId: string, status: OrderStatus): Promise<ActionResult<Order[]>> {
  try {
    const session = await requireAdmin();
    if (!ORDER_STATUSES.includes(status)) return { ok: false, error: "Unknown status." };
    const orders = await readOrders();
    if (!orders.some((o) => o.id === orderId)) return { ok: false, error: "Order not found." };
    const next = orders.map((o) => (o.id === orderId ? { ...o, status } : o));
    const repo = getRepository();
    await repo.writeCollection("orders", next);
    await repo.audit({ actor: session.sub, action: "order.status", detail: `${orderId} → ${status}` });
    return { ok: true, data: next };
  } catch (e) {
    return fail(e);
  }
}

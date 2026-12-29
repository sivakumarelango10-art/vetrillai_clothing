"use client";

import { RotateCcw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { restoreVersionAction } from "@/cms/actions";
import { call, showError } from "@/lib/call";
import type { VersionSummary } from "@/cms/schema";
import { AdminButton, AdminPageHeader, Panel } from "../admin-ui";
import { useEditor } from "../cms/editor-store";
import { ConfirmDialog, EmptyState, Loading, Notice, Pill, formatDateTime } from "../cms/ui";
import { useRead } from "../store/read";

const ACTIONS: Record<string, string> = {
  "auth.login": "Signed in",
  "draft.save": "Saved the draft",
  "draft.discard": "Discarded the draft",
  publish: "Published",
  "version.restore": "Restored a version",
  "media.upload": "Uploaded files",
  "media.delete": "Deleted files",
  "order.status": "Changed an order status",
  "order.refund": "Refunded an order",
  "inventory.set": "Changed stock",
  "review.approved": "Approved a review",
  "review.rejected": "Hid a review",
  "newsletter.export": "Exported newsletter addresses",
};

export function VersionHistory() {
  const dirty = useEditor((s) => s.dirty);
  const revision = useEditor((s) => s.snapshot.draftMeta.revision);
  const apply = useEditor((s) => s.applySnapshot);
  const { data, error, reload } = useRead("history", null, ["draft", "published"]);
  const { versions, audit } = data ?? {};
  // Publishing from this very screen shows up even while live updates are not connected.
  const publishedAt = useEditor((s) => s.snapshot.publishedMeta?.updatedAt);
  const shown = useRef(publishedAt);
  useEffect(() => {
    if (shown.current === publishedAt) return;
    shown.current = publishedAt;
    void reload();
  }, [publishedAt, reload]);
  const [target, setTarget] = useState<{ version: VersionSummary; publish: boolean } | null>(null);
  const [busy, setBusy] = useState(false);

  const restore = async () => {
    if (!target) return;
    setBusy(true);
    const res = await call(restoreVersionAction(target.version.id, revision, target.publish));
    setBusy(false);
    setTarget(null);
    if (!res.ok) return showError(res);
    apply(res.data);
    toast.success(target.publish ? "Version restored and live" : "Version loaded into the draft");
    void reload();
  };

  return (
    <>
      <AdminPageHeader title="Version history" description="Every time you publish, the whole site is kept here. Load an old version into the draft to look at it first, or put it live directly." />
      {error && <Notice tone="warning">{error}</Notice>}
      <Panel title="Published versions">
        {!versions && !error && <Loading className="h-40" />}
        {versions?.length === 0 && <EmptyState title="Nothing published yet">Your first version appears here after you press Publish.</EmptyState>}
        <ul className="divide-y divide-[#EAEAEA]">
          {versions?.map((v, i) => (
            <li key={v.id} className="flex flex-wrap items-center gap-3 py-3">
              <div className="min-w-0 flex-1 max-sm:basis-full">
                <p className="flex items-center gap-2 text-sm font-medium">
                  {formatDateTime(v.publishedAt)} {i === 0 && <Pill tone="solid">Live</Pill>}
                </p>
                <p className="mt-0.5 truncate text-xs text-[#666]">
                  {v.note || "No note"} · by {v.publishedBy}
                </p>
              </div>
                <div className="flex gap-2">
                  <AdminButton variant="outline" className="h-9 px-3" onClick={() => setTarget({ version: v, publish: false })}>
                    <RotateCcw /> Load into draft
                  </AdminButton>
                  {i > 0 && (
                    <AdminButton variant="outline" className="h-9 px-3" onClick={() => setTarget({ version: v, publish: true })}>
                      Restore live
                    </AdminButton>
                  )}
                </div>
            </li>
          ))}
        </ul>
      </Panel>
        <Panel title="Activity log" className="mt-6">
          {!audit && !error && <Loading className="h-24" />}
          {audit?.length === 0 && <p className="text-sm text-[#666]">No activity yet.</p>}
          <ul tabIndex={0} aria-label="Activity log" className="max-h-96 divide-y divide-[#EAEAEA] overflow-y-auto text-sm">
            {audit?.map((a) => (
              <li key={a.id} className="grid gap-x-4 py-2 sm:grid-cols-[190px_1fr]">
                <span className="text-[#666]">{formatDateTime(a.at)}</span>
                <span className="min-w-0 break-words">
                  <span className="font-medium">{ACTIONS[a.action] ?? a.action}</span> · {a.actor}
                  {a.detail && <span className="block truncate text-xs text-[#666]">{a.detail}</span>}
                </span>
              </li>
            ))}
          </ul>
        </Panel>
      <ConfirmDialog open={target !== null} busy={busy} onClose={() => setTarget(null)} onConfirm={restore} title={target?.publish ? "Put this version live?" : "Load this version into the draft?"} confirmLabel={target?.publish ? "Restore live" : "Load into draft"}>
        {target && `Version from ${formatDateTime(target.version.publishedAt)}. `}
        {target?.publish ? "It replaces the live store right away. The current version stays in this list." : "It replaces the current draft. The live store doesn't change until you publish."}
        {dirty && " Your unsaved edits will be lost."}
      </ConfirmDialog>
    </>
  );
}

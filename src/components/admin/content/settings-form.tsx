"use client";

import type { Field } from "@/cms/fields";
import { getPath, setPath } from "@/cms/fields";
import type { SiteContent } from "@/cms/schema";
import { AdminPageHeader, Panel } from "../admin-ui";
import { useEditor } from "../cms/editor-store";
import { FieldList } from "../cms/fields";

/** One panel of fields bound to a path in the site content, e.g. "settings.store". */
export function BoundFields({ path, fields, title, className }: { path: string; fields: Field[]; title?: string; className?: string }) {
  const value = useEditor((s) => getPath(s.content, path)) as Record<string, unknown>;
  const update = useEditor((s) => s.update);
  return (
    <Panel title={title} className={className}>
      <FieldList fields={fields} value={value} onChange={(v) => update((c) => setPath<SiteContent>(c, path, v))} />
    </Panel>
  );
}

export function SettingsScreen({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <div className="max-w-3xl">
      <AdminPageHeader title={title} description={description} />
      <div className="space-y-6">{children}</div>
    </div>
  );
}

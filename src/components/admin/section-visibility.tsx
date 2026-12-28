"use client";

import { useState } from "react";
import { toast } from "sonner";
import { sectionOf, type AdminSection } from "@/lib/admin-sections";
import { setHiddenSectionsAction } from "@/server/actions/admin";
import { useAccess } from "./access";
import { AdminButton, AdminPageHeader, Panel } from "./admin-ui";
import { AdminSwitch } from "./cms/fields";
import { Notice, Pill } from "./cms/ui";
import { NAV } from "./nav";
import { attempt } from "./store/live";

/** Where a developer turns admin sections off and on. Open admin panels follow at once. */
export function SectionVisibility() {
  const { hidden, reload } = useAccess();
  const [saving, setSaving] = useState<{ sections: AdminSection[]; hide: boolean } | null>(null);
  const isHidden = (s: AdminSection) => (saving?.sections.includes(s) ? saving.hide : hidden.has(s));

  const change = async (sections: AdminSection[], hide: boolean, what: string) => {
    setSaving({ sections, hide });
    if (await attempt(setHiddenSectionsAction(sections, hide))) {
      toast.success(`${what} ${hide ? "hidden from" : "shown to"} administrators`);
      await reload();
    }
    setSaving(null);
  };

  return (
    <div className="max-w-3xl">
      <AdminPageHeader title="Section visibility" description="Choose what administrators see in their menu. You always see everything." />
      <div className="space-y-6">
        <Notice>
          A hidden section leaves the menu, its address stops opening and its settings can&apos;t be changed by an administrator. The store itself doesn&apos;t change. Panels that are open follow within a second or two.
        </Notice>
        {NAV.map((g) => {
          const sections = g.items.flatMap((i) => sectionOf(i.href) ?? []);
          const allHidden = sections.every(isHidden);
          const title = g.title || "Overview";
          return (
            <Panel
              key={title}
              title={title}
              action={
                sections.length > 1 && (
                  <AdminButton variant="outline" className="h-9 px-3" disabled={saving !== null} aria-label={`${allHidden ? "Show" : "Hide"} all of ${title}`} onClick={() => void change(sections, !allHidden, title)}>
                    {allHidden ? "Show all" : "Hide all"}
                  </AdminButton>
                )
              }
            >
              <ul className="divide-y divide-[#EAEAEA]">
                {g.items.map(({ href, label, icon: Icon }) => {
                  const section = sectionOf(href);
                  return (
                    <li key={href} className="flex min-h-12 items-center gap-3 text-sm">
                      <Icon className="size-4 shrink-0 stroke-[1.75] text-[#666]" aria-hidden />
                      <span className="min-w-0 flex-1 font-medium">{label}</span>
                      {section ? (
                        <>
                          <span className="text-xs text-[#666]">{isHidden(section) ? "Hidden" : "Shown"}</span>
                          <AdminSwitch checked={!isHidden(section)} label={`Show ${label} to administrators`} onChange={(show) => !saving && void change([section], !show, label)} />
                        </>
                      ) : (
                        <Pill>Always shown</Pill>
                      )}
                    </li>
                  );
                })}
              </ul>
            </Panel>
          );
        })}
      </div>
    </div>
  );
}

"use client";

import { Pencil, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { SECTION_META, createSection, type Section } from "@/cms/schema";
import { inWindow } from "@/cms/storefront-view";
import { sectionLabel } from "@/cms/validate";
import { AdminLink, useAccess } from "../access";
import { AdminButton, AdminPageHeader, Panel } from "../admin-ui";
import { useEditor } from "../cms/editor-store";
import { AdminSwitch } from "../cms/fields";
import { EmptyState, Pill, TableWrap, Th, formatDateTime } from "../cms/ui";
import { bannerSections } from "./campaigns";

export function BannersScreen() {
  const { can } = useAccess();
  const pages = useEditor((s) => s.content.pages);
  const campaigns = useEditor((s) => s.content.marketing.campaigns);
  const update = useEditor((s) => s.update);
  const router = useRouter();
  const [now] = useState(() => Date.now());
  const banners = bannerSections(pages);
  const href = (page: (typeof pages)[number], id: string) => `${page.kind === "home" ? "/admin/website/homepage" : `/admin/website/pages/${page.id}`}?section=${id}`;
  return (
    <>
      <AdminPageHeader
        title="Promotional banners"
        description="Every banner, promo tile, video and countdown on the site in one place."
        actions={
          can("/admin/website/homepage") && <AdminButton
            onClick={() => {
              const s = createSection("promoBanner", { heading: "New banner", heightDesktop: "60", heightMobile: "60", primaryCta: { label: "Shop now", href: "/shop" } }) as Section;
              update((c) => ({ ...c, pages: c.pages.map((p) => (p.kind === "home" ? { ...p, sections: [...p.sections, { ...s, visible: false }] } : p)) }));
              router.push(`/admin/website/homepage?section=${s.id}`);
            }}
          >
            <Plus /> New homepage banner
          </AdminButton>
        }
      />
      <Panel>
        {banners.length === 0 ? (
          <EmptyState title="No banners yet">Add one to the homepage or any page.</EmptyState>
        ) : (
          <TableWrap>
            <thead>
              <tr>
                <Th>Banner</Th>
                <Th>Page</Th>
                <Th>Schedule</Th>
                <Th>Shown</Th>
                <Th />
              </tr>
            </thead>
            <tbody>
              {banners.map(({ page, section: s }) => {
                const campaign = campaigns.find((c) => c.sectionId === s.id);
                const heading = (s.settings as { heading?: string }).heading;
                return (
                  <tr key={s.id}>
                    <td>
                      <span className="block font-medium">{heading || sectionLabel(s)}</span>
                      <span className="block text-xs text-[#666]">{SECTION_META[s.type].label}</span>
                    </td>
                    <td data-label="On">{page.title}</td>
                    <td className="text-xs">
                      {campaign ? <span>Campaign: {campaign.name}</span> : s.startsAt || s.endsAt ? `${s.startsAt ? formatDateTime(s.startsAt) : "Now"} to ${s.endsAt ? formatDateTime(s.endsAt) : "no end"}` : "Always"}{" "}
                      {(s.startsAt || s.endsAt) && !inWindow(s, now) && <Pill>Not showing now</Pill>}
                    </td>
                    <td>
                      <AdminSwitch checked={s.visible} label={`Show ${heading || sectionLabel(s)}`} onChange={(visible) => update((c) => ({ ...c, pages: c.pages.map((p) => (p.id === page.id ? { ...p, sections: p.sections.map((x) => (x.id === s.id ? { ...x, visible } : x)) } : p)) }))} />
                    </td>
                    <td className="text-right">
                      <AdminLink href={href(page, s.id)} aria-label={`Edit ${heading || sectionLabel(s)}`} className="inline-flex size-9 items-center justify-center rounded-md text-[#666] hover:bg-[#F2F2F2] hover:text-[#111]">
                        <Pencil className="size-4" />
                      </AdminLink>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </TableWrap>
        )}
      </Panel>
    </>
  );
}

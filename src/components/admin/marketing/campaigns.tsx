"use client";

import { ArrowLeft, Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import type { Field } from "@/cms/fields";
import { campaignSchema, newId, type Campaign, type CmsPage } from "@/cms/schema";
import { campaignStatus, type CampaignStatus } from "@/cms/storefront-view";
import { sectionLabel } from "@/cms/validate";
import { AdminButton, AdminPageHeader, Panel } from "../admin-ui";
import { useContentSlice, useEditor } from "../cms/editor-store";
import { AdminSwitch, FieldList } from "../cms/fields";
import { ConfirmDialog, EmptyState, IconBtn, Notice, Pill, formatDateTime } from "../cms/ui";

const STATUS: Record<CampaignStatus, { label: string; tone: "solid" | "outline" | "muted" }> = {
  live: { label: "Live", tone: "solid" },
  scheduled: { label: "Scheduled", tone: "outline" },
  ended: { label: "Ended", tone: "muted" },
  paused: { label: "Paused", tone: "muted" },
};

export const BANNER_TYPES = ["promoBanner", "promoGrid", "countdown", "videoBanner"];
export const bannerSections = (pages: CmsPage[]) => pages.flatMap((page) => page.sections.filter((s) => BANNER_TYPES.includes(s.type)).map((section) => ({ page, section })));

export function CampaignsScreen() {
  const [marketing, setMarketing] = useContentSlice("marketing");
  const pages = useEditor((s) => s.content.pages);
  const collections = useEditor((s) => s.content.catalog.collections);
  const [now] = useState(() => Date.now());
  const [editing, setEditing] = useState<string | null>(null);
  const [removing, setRemoving] = useState<Campaign | null>(null);
  const list = marketing.campaigns;
  const set = (campaigns: Campaign[]) => setMarketing({ ...marketing, campaigns });
  const current = list.find((c) => c.id === editing);

  if (current) {
    const none = { value: "", label: "None" };
    const fields: Field[] = [
      { kind: "text", key: "name", label: "Campaign name", max: 80 },
      { kind: "toggle", key: "enabled", label: "Active" },
      { kind: "datetime", key: "startsAt", label: "Starts", help: "Your local time. Empty starts when you publish." },
      { kind: "datetime", key: "endsAt", label: "Ends", help: "Empty keeps it running." },
      {
        kind: "group",
        label: "What runs during the campaign",
        fields: [
          { kind: "text", key: "announcementText", label: "Announcement bar message", help: "Added in front of the usual messages.", max: 140 },
          { kind: "select", key: "sectionId", label: "Banner", help: "This section only shows while the campaign runs.", options: [none, ...bannerSections(pages).map(({ page, section }) => ({ value: section.id, label: `${page.title}: ${sectionLabel(section)}` }))] },
          { kind: "select", key: "landingPage", label: "Landing page", help: "This page only opens while the campaign runs.", options: [none, ...pages.filter((p) => !["home", "about", "contact"].includes(p.kind)).map((p) => ({ value: p.slug, label: p.title }))] },
          { kind: "select", key: "couponCode", label: "Coupon", help: "This code only works while the campaign runs.", options: [none, ...marketing.coupons.map((c) => ({ value: c.code, label: c.code }))] },
          { kind: "select", key: "collection", label: "Collection to promote", help: "The announcement links here if there is no landing page.", options: [none, ...collections.map((c) => ({ value: c.slug, label: c.name }))] },
        ],
      },
      { kind: "textarea", key: "notes", label: "Internal notes", max: 400 },
    ];
    return (
      <div className="max-w-2xl">
        <div className="mb-6 flex items-center gap-2">
          <IconBtn label="Back to campaigns" onClick={() => setEditing(null)}>
            <ArrowLeft />
          </IconBtn>
          <h1 className="min-w-0 flex-1 truncate text-2xl font-semibold tracking-[-0.02em]">{current.name || "Campaign"}</h1>
          <Pill tone={STATUS[campaignStatus(current, now)].tone}>{STATUS[campaignStatus(current, now)].label}</Pill>
        </div>
        <Panel>
          <FieldList fields={fields} value={current as unknown as Record<string, unknown>} onChange={(v) => set(list.map((c) => (c.id === current.id ? (v as unknown as Campaign) : c)))} />
        </Panel>
      </div>
    );
  }

  return (
    <div className="max-w-4xl">
      <AdminPageHeader
        title="Campaigns"
        description="Run an announcement, banner, landing page and coupon together between two dates."
        actions={
          <AdminButton
            onClick={() => {
              const c = campaignSchema.parse({ id: newId("cmp"), name: "New campaign", enabled: false });
              set([c, ...list]);
              setEditing(c.id);
            }}
          >
            <Plus /> New campaign
          </AdminButton>
        }
      />
      <div className="space-y-4">
        <Notice>Publish once with the dates set. The store then starts and stops the campaign by itself, within about 5 minutes of the time.</Notice>
        {list.length === 0 ? (
          <EmptyState title="No campaigns yet">Create one for your next sale or festival.</EmptyState>
        ) : (
          <Panel>
            <ul className="divide-y divide-[#EAEAEA]">
              {list.map((c) => {
                const st = STATUS[campaignStatus(c, now)];
                return (
                  <li key={c.id} className="flex flex-wrap items-center gap-3 py-3 first:pt-0 last:pb-0">
                    <button type="button" onClick={() => setEditing(c.id)} className="min-w-0 flex-1 text-left">
                      <span className="block truncate text-sm font-medium">{c.name}</span>
                      <span className="block text-xs text-[#666]">
                        {c.startsAt ? formatDateTime(c.startsAt) : "Now"} to {c.endsAt ? formatDateTime(c.endsAt) : "no end date"}
                      </span>
                    </button>
                    <Pill tone={st.tone}>{st.label}</Pill>
                    <AdminSwitch checked={c.enabled} label={`${c.name} active`} onChange={(enabled) => set(list.map((x) => (x.id === c.id ? { ...x, enabled } : x)))} />
                    <IconBtn label={`Edit ${c.name}`} onClick={() => setEditing(c.id)}>
                      <Pencil />
                    </IconBtn>
                    <IconBtn danger label={`Delete ${c.name}`} onClick={() => setRemoving(c)}>
                      <Trash2 />
                    </IconBtn>
                  </li>
                );
              })}
            </ul>
          </Panel>
        )}
      </div>
      <ConfirmDialog
        open={removing !== null}
        onClose={() => setRemoving(null)}
        onConfirm={() => {
          set(list.filter((c) => c.id !== removing?.id));
          setRemoving(null);
        }}
        title={`Delete “${removing?.name}”?`}
        confirmLabel="Delete campaign"
        danger
      >
        Its banner, page and coupon stay, but they are no longer limited to the campaign dates and show all the time.
      </ConfirmDialog>
    </div>
  );
}

"use client";

import { Boxes, CalendarClock, GalleryVertical, History, House, Images, LayoutTemplate, Palette, Tag } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { deriveStock } from "@/cms/catalog";
import { campaignStatus } from "@/cms/storefront-view";
import { AdminPageHeader, Panel, StatCard } from "./admin-ui";
import { useEditor } from "./cms/editor-store";
import { EmptyState, Pill, formatDateTime } from "./cms/ui";
import { StockPill } from "./store/products-table";

const SHORTCUTS = [
  { href: "/admin/website/homepage", label: "Edit the homepage", icon: House },
  { href: "/admin/products/new", label: "Add a product", icon: Tag },
  { href: "/admin/website/design", label: "Change colours and fonts", icon: Palette },
  { href: "/admin/website/media", label: "Upload images", icon: Images },
  { href: "/admin/marketing/campaigns", label: "Plan a campaign", icon: CalendarClock },
  { href: "/admin/website/versions", label: "Restore an earlier version", icon: History },
];

export function AdminDashboard() {
  const content = useEditor((s) => s.content);
  const snapshot = useEditor((s) => s.snapshot);
  const dirty = useEditor((s) => s.dirty);
  const [now] = useState(() => Date.now());
  const products = content.catalog.products.map((p) => deriveStock(p, content.badges.lowStockThreshold));
  const low = products.filter((p) => p.status === "published" && p.stockStatus !== "in_stock").sort((a, b) => a.stock - b.stock);
  const campaigns = content.marketing.campaigns.filter((c) => ["live", "scheduled"].includes(campaignStatus(c, now)));
  const { draftMeta, publishedMeta } = snapshot;
  return (
    <>
      <AdminPageHeader title="Dashboard" description="What's in your store and what's waiting to go live." />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Products" value={products.length} hint={`${products.filter((p) => p.status === "published").length} published`} icon={Tag} />
        <StatCard label="Low or out of stock" value={low.length} hint={`Fewer than ${content.badges.lowStockThreshold} pieces`} icon={Boxes} />
        <StatCard label="Collections" value={content.catalog.collections.length} hint={`${content.catalog.collections.filter((c) => c.visible).length} visible`} icon={GalleryVertical} />
        <StatCard label="Pages" value={content.pages.length} hint={`${content.pages.filter((p) => p.visible).length} visible`} icon={LayoutTemplate} />
      </div>
      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <Panel title="Website" className="xl:col-span-1">
          <dl className="space-y-3 text-sm">
            <div>
              <dt className="text-xs text-[#666]">Status</dt>
              <dd className="mt-1">{dirty ? <Pill tone="outline">Unsaved changes</Pill> : !publishedMeta && draftMeta.revision === 0 ? <Pill>Original site, no edits yet</Pill> : snapshot.hasUnpublishedChanges ? <Pill tone="outline">Changes waiting to be published</Pill> : <Pill tone="solid">Live store is up to date</Pill>}</dd>
            </div>
            <div>
              <dt className="text-xs text-[#666]">Last published</dt>
              <dd>{publishedMeta ? `${formatDateTime(publishedMeta.updatedAt)} by ${publishedMeta.updatedBy}` : "Not yet. Visitors see the original site."}</dd>
            </div>
            <div>
              <dt className="text-xs text-[#666]">Draft last saved</dt>
              <dd>{draftMeta.revision > 0 && draftMeta.updatedAt ? `${formatDateTime(draftMeta.updatedAt)} by ${draftMeta.updatedBy}` : "No changes saved yet"}</dd>
            </div>
            <div>
              <dt className="text-xs text-[#666]">Storage</dt>
              <dd>{snapshot.storage.description}</dd>
            </div>
          </dl>
        </Panel>
        <Panel title="Quick actions" className="xl:col-span-2">
          <ul className="grid gap-2 sm:grid-cols-2">
            {SHORTCUTS.map(({ href, label, icon: Icon }) => (
              <li key={href}>
                <Link href={href} className="flex min-h-12 items-center gap-3 rounded-lg border border-[#EAEAEA] px-4 text-sm font-medium hover:border-[#111]">
                  <Icon className="size-4" /> {label}
                </Link>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Panel title="Needs restocking" action={<Link href="/admin/inventory" className="text-xs underline underline-offset-2">Inventory</Link>}>
          {low.length === 0 ? (
            <EmptyState title="Everything is well stocked" />
          ) : (
            <ul className="divide-y divide-[#EAEAEA]">
              {low.slice(0, 6).map((p) => (
                <li key={p.id} className="flex items-center gap-3 py-2.5 text-sm">
                  <Link href={`/admin/products/${p.id}`} className="min-w-0 flex-1 truncate font-medium hover:underline">
                    {p.name}
                  </Link>
                  <span className="tabular-nums">{p.stock}</span>
                  <StockPill product={p} />
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel title="Campaigns" action={<Link href="/admin/marketing/campaigns" className="text-xs underline underline-offset-2">All campaigns</Link>}>
          {campaigns.length === 0 ? (
            <EmptyState title="No live or scheduled campaigns" />
          ) : (
            <ul className="divide-y divide-[#EAEAEA]">
              {campaigns.map((c) => (
                <li key={c.id} className="flex items-center gap-3 py-2.5 text-sm">
                  <span className="min-w-0 flex-1 truncate font-medium">{c.name}</span>
                  {campaignStatus(c, now) === "live" ? <Pill tone="solid">Live</Pill> : <Pill tone="outline">Starts {formatDateTime(c.startsAt)}</Pill>}
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </>
  );
}

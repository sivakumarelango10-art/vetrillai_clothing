"use client";

import { CalendarClock, History, House, Images, IndianRupee, Palette, ShoppingCart, Tag, Users } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toRestock } from "@/cms/sizes";
import { campaignStatus } from "@/cms/storefront-view";
import { countOf, formatDate, formatPrice } from "@/lib/format";
import { dashboardAction } from "@/server/actions/admin";
import { AdminLink, useAccess } from "./access";
import { AdminPageHeader, Panel, RevenueChart, StatCard } from "./admin-ui";
import { useEditor } from "./cms/editor-store";
import { EmptyState, Notice, Pill, formatDateTime } from "./cms/ui";
import { useRemote, useStock } from "./store/live";
import { PaymentPill } from "./store/orders";

const SHORTCUTS = [
  { href: "/admin/website/homepage", label: "Edit the homepage", icon: House },
  { href: "/admin/products/new", label: "Add a product", icon: Tag },
  { href: "/admin/website/design", label: "Change colours and fonts", icon: Palette },
  { href: "/admin/website/media", label: "Upload images", icon: Images },
  { href: "/admin/marketing/campaigns", label: "Plan a campaign", icon: CalendarClock },
  { href: "/admin/website/versions", label: "Restore an earlier version", icon: History },
];

/** Products shown under "Needs restocking". */
const RESTOCK = 8;

function RecentOrder({ id, children }: { id: string; children: React.ReactNode }) {
  const row = "flex items-center gap-3 py-2.5 text-sm";
  return (
    <AdminLink href={`/admin/orders?open=${id}`} className={`${row} hover:bg-[#FAFAFA]`} otherwise={<div className={row}>{children}</div>}>
      {children}
    </AdminLink>
  );
}

export function AdminDashboard() {
  const { can } = useAccess();
  const content = useEditor((s) => s.content);
  const snapshot = useEditor((s) => s.snapshot);
  const dirty = useEditor((s) => s.dirty);
  const [now] = useState(() => Date.now());
  const { data, error } = useRemote("dashboard", dashboardAction, ["order", "customer", "published", "inbox"]);
  const { stock, at: stockAt, error: stockError } = useStock();
  const restock = toRestock(content.catalog.products, stock, content.badges);
  const todo = data
    ? [
        { n: data.pending, label: data.pending === 1 ? "new or unpaid order" : "new or unpaid orders", href: "/admin/orders" },
        { n: data.toShip, label: data.toShip === 1 ? "order to ship" : "orders to ship", href: "/admin/orders" },
        { n: data.refundsDue, label: data.refundsDue === 1 ? "refund due" : "refunds due", href: "/admin/orders" },
        { n: data.pendingReviews, label: data.pendingReviews === 1 ? "review to check" : "reviews to check", href: "/admin/reviews" },
        { n: data.newMessages, label: data.newMessages === 1 ? "new message" : "new messages", href: "/admin/messages" },
      ].filter((t) => t.n > 0 && can(t.href))
    : [];
  const campaigns = content.marketing.campaigns.filter((c) => ["live", "scheduled"].includes(campaignStatus(c, now)));
  const { draftMeta, publishedMeta } = snapshot;
  return (
    <>
      <AdminPageHeader title="Dashboard" description="Sales, stock and what's waiting for you. It updates by itself." />
      {error && <div className="mb-6"><Notice tone="warning">{error}</Notice></div>}
      {!data && !error && <div className="h-32 animate-pulse rounded-xl bg-white" />}
      {data && (
        <>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
            <StatCard label="Revenue" value={data.revenue} money hint={countOf(data.paidOrders, "paid order")} icon={IndianRupee} />
            <StatCard label="Orders" value={data.orders} hint={`${data.pending} pending, ${data.toShip} to ship`} icon={ShoppingCart} />
            <StatCard label="Customers" value={data.customers} hint="With an account" icon={Users} />
            <StatCard label="Products" value={data.products} hint="Published" icon={Tag} />
          </div>
          {todo.length > 0 && (
            <ul className="mt-4 flex flex-wrap gap-2" aria-label="Waiting for you">
              {todo.map((t) => (
                <li key={t.label}>
                  <Link href={t.href} className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-[#D6D6D6] bg-white px-4 text-sm hover:border-[#111]"><strong className="font-semibold tabular-nums">{t.n}</strong> {t.label}</Link>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-6 grid gap-6 xl:grid-cols-3">
            <Panel title="Last 6 months" className="xl:col-span-2" action={<Link href="/admin/analytics" className="inline-flex items-center text-xs underline underline-offset-2">Analytics</Link>}>
              <RevenueChart data={data.months} />
            </Panel>
            <Panel title="Recent orders" action={<AdminLink href="/admin/orders" className="inline-flex items-center text-xs underline underline-offset-2">All orders</AdminLink>}>
              {data.recent.length === 0 ? (
                <EmptyState title="No orders yet" />
              ) : (
                <ul className="divide-y divide-[#EAEAEA]">
                  {data.recent.map((o) => (
                    <li key={o.id}>
                      <RecentOrder id={o.id}>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-medium">{o.customerName}</span>
                          <span className="text-xs text-[#666]">{o.number} · {formatDate(o.createdAt)}</span>
                        </span>
                        <span className="text-right">
                          <span className="block tabular-nums">{formatPrice(o.total)}</span>
                          <PaymentPill status={o.paymentStatus} />
                        </span>
                      </RecentOrder>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          </div>
        </>
      )}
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
            {SHORTCUTS.filter((s) => can(s.href)).map(({ href, label, icon: Icon }) => (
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
        <Panel title="Needs restocking" action={<AdminLink href="/admin/inventory" className="inline-flex items-center text-xs underline underline-offset-2">Inventory</AdminLink>}>
          {!restock.length ? (
            <EmptyState title={stockAt ? "Everything is well stocked" : stockError ? "The stock can’t be shown right now" : "Loading…"} />
          ) : (
            <ul className="divide-y divide-[#EAEAEA]">
              {restock.slice(0, RESTOCK).map((p) => (
                <li key={p.id} className="flex items-center gap-3 py-2.5 text-sm">
                  <Link href={`/admin/products/${p.id}`} className="min-w-0 flex-1 hover:underline touch:flex touch:min-h-11 touch:flex-col touch:justify-center">
                    <span className="block truncate font-medium">{p.name}</span>
                    {p.total > 0 && p.low.length > 0 && <span className="block text-xs text-[#666]">{p.low.map((l) => `${l.left ? `${l.left} left` : "Out"}: ${l.sizes.join(", ")}`).join(" · ")}</span>}
                  </Link>
                  <Pill tone={p.total ? "outline" : "danger"}>{p.total ? `${p.total} in total` : "Out of stock"}</Pill>
                </li>
              ))}
              {restock.length > RESTOCK && (
                <li className="py-2.5 text-sm text-[#666]">
                  And {restock.length - RESTOCK} more. Choose “Running low” in Inventory to see all.
                </li>
              )}
            </ul>
          )}
        </Panel>
        {can("/admin/marketing/campaigns") && (
          <Panel title="Campaigns" action={<Link href="/admin/marketing/campaigns" className="inline-flex items-center text-xs underline underline-offset-2">All campaigns</Link>}>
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
        )}
      </div>
    </>
  );
}

"use client";

import { ChartNoAxesColumn, IndianRupee, ShoppingCart } from "lucide-react";
import { formatPrice } from "@/lib/format";
import { dashboardAction } from "@/server/actions/admin";
import { AdminPageHeader, BarList, Panel, RevenueChart, StatCard } from "../admin-ui";
import { useEditor } from "../cms/editor-store";
import { Notice } from "../cms/ui";
import { useRemote } from "./live";

/* ------------------------------ Analytics ------------------------------ */

export function AnalyticsScreen() {
  const threshold = useEditor((s) => s.content.badges.lowStockThreshold);
  const { data, error } = useRemote(`dashboard:${threshold}`, () => dashboardAction(threshold), ["order"]);
  return (
    <>
      <AdminPageHeader title="Analytics" description="Revenue counts paid orders. Refunded and cancelled orders are left out." />
      {error && <Notice tone="warning">{error}</Notice>}
      {!data && !error && <div className="h-64 animate-pulse rounded-xl bg-white" />}
      {data && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard label="Revenue" value={data.revenue} money hint="All time, paid orders" icon={IndianRupee} />
            <StatCard label="Paid orders" value={data.paidOrders} hint={`${data.orders.toLocaleString("en-IN")} placed in total`} icon={ShoppingCart} />
            <StatCard label="Average paid order" value={data.paidOrders ? Math.round(data.revenue / data.paidOrders) : 0} money hint="All time" icon={ChartNoAxesColumn} />
          </div>
          <div className="grid gap-6 xl:grid-cols-3">
            <Panel title="Last 6 months" className="xl:col-span-2">
              <RevenueChart data={data.months} />
            </Panel>
            <Panel title="Best sellers">{data.topProducts.length ? <BarList data={data.topProducts.map((p) => ({ label: p.name, value: p.revenue }))} format={formatPrice} /> : <p className="text-sm text-[#666]">Shows up after the first paid order.</p>}</Panel>
          </div>
        </div>
      )}
    </>
  );
}

"use client";

import { RefreshCw } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { call, showError } from "@/lib/call";
import { formatFollowers } from "@/lib/followers";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { syncInstagramAction } from "@/server/actions/admin";
import { AdminButton, Panel } from "../admin-ui";
import { Loading, Notice, Pill, formatDateTime } from "../cms/ui";
import { useRead } from "../store/read";

export function InstagramSync() {
  const { data, error, reload } = useRead("instagram", null);
  const [busy, setBusy] = useState(false);

  const sync = async () => {
    setBusy(true);
    const res = await call(syncInstagramAction());
    if (res.ok) toast.success("Follower count updated", { description: `${res.data.followers.toLocaleString("en-IN")} followers. The store shows ${formatFollowers(res.data.followers)}.` });
    else showError(res);
    // A failed sync changes the status too.
    await reload();
    setBusy(false);
  };

  if (error && !data) return <Notice tone="warning">{error}</Notice>;
  if (!data) return <Loading className="h-40 bg-white" />;
  if (!data.ready) return <Notice tone="warning">The follower count isn&apos;t set up in the database yet. Apply supabase/migrations/0009_instagram.sql to turn it on. Until then the store shows {formatFollowers(data.followers)}.</Notice>;

  const status = !data.connected ? "Not connected" : data.running ? "Syncing" : data.problem ? "Last sync failed" : data.syncedAt ? "Up to date" : "Not synced yet";
  const rows: [string, React.ReactNode][] = [
    ["Last successful sync", data.syncedAt ? formatDateTime(data.syncedAt) : "Never"],
    ["Automatic sync", data.scheduled ? "Every 6 hours" : "Off. Set CRON_SECRET on the server to turn it on."],
    ...(data.tokenExpiresAt && !data.problem ? ([["Access until", `${formatDate(data.tokenExpiresAt)}, renewed automatically`]] as [string, React.ReactNode][]) : []),
  ];
  return (
    <Panel
      title="Instagram followers"
      action={
        <AdminButton type="button" variant="outline" disabled={busy || data.running || !data.connected} onClick={() => void sync()}>
          <RefreshCw className={cn(busy && "animate-spin motion-reduce:animate-none")} /> {busy ? "Syncing…" : "Sync now"}
        </AdminButton>
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p>
          <span className="block text-3xl font-semibold tabular-nums">{data.followers.toLocaleString("en-IN")}</span>
          <span className="text-sm text-[#666]">{data.syncedAt ? `Shown on the store as ${formatFollowers(data.followers)}` : `Starting number, not from Instagram yet. Shown as ${formatFollowers(data.followers)}`}</span>
        </p>
        <span role="status">
          <Pill tone={data.problem ? "danger" : data.connected && data.syncedAt ? "solid" : "outline"}>{status}</Pill>
        </span>
      </div>
      <dl className="mt-5 divide-y divide-[#EAEAEA] border-t border-[#EAEAEA] text-sm">
        {rows.map(([name, value]) => (
          <div key={name} className="flex flex-wrap justify-between gap-x-6 gap-y-1 py-3 last:pb-0">
            <dt className="text-[#666]">{name}</dt>
            <dd className="font-medium">{value}</dd>
          </div>
        ))}
      </dl>
      {(!data.connected || data.problem) && (
        <div className="mt-5">
          <Notice tone="warning">
            {data.connected ? `${data.problem} The store keeps showing the last number.` : "Instagram isn't connected yet. The account must be a Business or Creator account. Create an access token in the Meta app dashboard and set it as INSTAGRAM_ACCESS_TOKEN on the server; the README explains how."}
          </Notice>
        </div>
      )}
    </Panel>
  );
}

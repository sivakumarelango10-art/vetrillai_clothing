"use client";

import { RefreshCw } from "lucide-react";
import { useState } from "react";
import { errorInfo } from "@/lib/errors";
import { errorLogAction, type LoggedError } from "@/server/actions/admin";
import { AdminButton, AdminPageHeader, Panel } from "../admin-ui";
import { Segmented } from "../cms/fields";
import { EmptyState, Notice, Pagination, Pill, SearchInput, formatDateTime } from "../cms/ui";
import { useDebounced, useRemote } from "./live";

const SOURCES: Record<LoggedError["source"], string> = { page: "Page", api: "API", action: "Form or button", auth: "Sign-in", payment: "Payment", email: "Email", cms: "Website editor" };
type Kind = "all" | "failures" | "access";

export function ErrorLogScreen() {
  const [kind, setKind] = useState<Kind>("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const term = useDebounced(search);
  const { data, error, loading, reload } = useRemote(`${kind}:${term}:${page}`, () => errorLogAction({ kind, search: term, page }), ["errors"]);
  return (
    <>
      <AdminPageHeader
        title="Error log"
        description="Problems visitors ran into in the last 30 days. Names, email addresses and passwords are never stored here."
        actions={
          <AdminButton variant="outline" disabled={loading} onClick={() => void reload()}>
            <RefreshCw /> Refresh
          </AdminButton>
        }
      />
      <Panel>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <Segmented<Kind> label="Show" value={kind} onChange={(v) => { setKind(v); setPage(1); }} options={[{ value: "all", label: "All" }, { value: "failures", label: "Failures" }, { value: "access", label: "Access" }]} />
          <SearchInput value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Search by reference or place" />
        </div>
        <div className="mt-4" aria-busy={loading}>
          {error && <Notice tone="warning">{error}</Notice>}
          {!data && !error && <div className="h-40 animate-pulse rounded-lg bg-[#F2F2F2]" />}
          {data && !data.ready && <Notice tone="warning">The error log isn&apos;t set up in the database yet. Apply supabase/migrations/0003_error_log.sql to turn it on. Until then, errors appear only in the server logs of your host.</Notice>}
          {data?.ready && data.rows.length === 0 && <EmptyState title={term || kind !== "all" ? "Nothing matches" : "No errors recorded"}>{term || kind !== "all" ? "Try another reference or show all entries." : "When something fails for a visitor, it appears here with the reference they saw."}</EmptyState>}
          <ul className="divide-y divide-[#EAEAEA]">
            {data?.rows.map((r) => (
              <li key={r.id} className="py-4">
                <p className="flex flex-wrap items-center gap-2 text-sm">
                  <Pill tone={r.status >= 500 ? "danger" : "outline"}>{r.status}</Pill>
                  <span className="font-medium">{errorInfo(r.status).title}</span>
                  <span className="text-[#666]">{SOURCES[r.source] ?? r.source}</span>
                  {r.hits > 1 && <Pill>{r.hits} times</Pill>}
                </p>
                {r.message && <p className="mt-1.5 text-sm break-words text-[#444]">{r.message}</p>}
                <p className="mt-1.5 text-xs break-words text-[#666]">
                  {formatDateTime(r.lastSeen)} · {r.route || "unknown place"} · {r.code} · reference {r.reference}
                </p>
              </li>
            ))}
          </ul>
          {data && <Pagination table={{ total: data.total, page, pages: Math.ceil(data.total / data.pageSize), setPage }} />}
        </div>
      </Panel>
    </>
  );
}

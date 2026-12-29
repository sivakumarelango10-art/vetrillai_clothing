"use client";

import { Download, Star } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { downloadCsv } from "@/lib/csv";
import { formatDate, storeDay } from "@/lib/format";
import { cn } from "@/lib/utils";
import { exportSubscribersAction, handleMessageAction, inboxAction, moderateReviewAction, reviewsAction, type AdminReview } from "@/server/actions/admin";
import { AdminButton, AdminPageHeader, Panel } from "../admin-ui";
import { useEditor } from "../cms/editor-store";
import { Segmented } from "../cms/fields";
import { EmptyState, Notice, Pagination, Pill, formatDateTime } from "../cms/ui";
import { attempt, useRemote } from "./live";

function useProductName() {
  const products = useEditor((s) => s.content.catalog.products);
  return (id: string) => products.find((p) => p.id === id)?.name ?? "Deleted product";
}

/* ------------------------------ Reviews ------------------------------ */

export function ReviewsScreen() {
  const [status, setStatus] = useState<AdminReview["status"]>("pending");
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState("");
  const name = useProductName();
  const { data, error, loading, reload } = useRemote(`${status}:${page}`, () => reviewsAction(status, page), ["inbox"]);
  const decide = async (id: string, next: "approved" | "rejected") => {
    setBusy(id);
    if (await attempt(moderateReviewAction(id, next))) toast.success(next === "approved" ? "Review is on the product page" : "Review hidden");
    await reload();
    setBusy("");
  };
  return (
    <>
      <AdminPageHeader title="Reviews" description="Customer reviews appear on the product page after you approve them." />
      <Panel>
        <Segmented label="Show" value={status} onChange={(v) => { setStatus(v); setPage(1); }} options={[{ value: "pending", label: "To check" }, { value: "approved", label: "Approved" }, { value: "rejected", label: "Hidden" }]} />
        <div className="mt-4" aria-busy={loading}>
          {error && <Notice tone="warning">{error}</Notice>}
          {!data && !error && <div className="h-40 animate-pulse rounded-lg bg-[#F2F2F2]" />}
          {data?.rows.length === 0 && <EmptyState title={status === "pending" ? "Nothing to check" : "No reviews here"} />}
          <ul className="divide-y divide-[#EAEAEA]">
            {data?.rows.map((r) => (
              <li key={r.id} className="flex flex-wrap items-start gap-4 py-4">
                <div className="min-w-0 flex-1 basis-72">
                  <p className="flex flex-wrap items-center gap-2 text-sm">
                    <span className="flex" role="img" aria-label={`${r.rating} out of 5`}>
                      {[1, 2, 3, 4, 5].map((n) => <Star key={n} className={cn("size-3.5", n <= r.rating ? "fill-[#111] text-[#111]" : "text-[#D6D6D6]")} />)}
                    </span>
                    <span className="font-medium">{r.title}</span>
                    {r.verified && <Pill>Bought it</Pill>}
                  </p>
                  <p className="mt-1.5 text-sm break-words whitespace-pre-line text-[#444]">{r.body}</p>
                  <p className="mt-1.5 text-xs text-[#666]">
                    {r.author} · {formatDate(r.date)} · <Link href={`/admin/products/${r.productId}`} className="underline underline-offset-2">{name(r.productId)}</Link>
                  </p>
                </div>
                <div className="flex gap-2">
                  {status !== "rejected" && <AdminButton variant="outline" className="h-9 px-3" disabled={busy === r.id} onClick={() => void decide(r.id, "rejected")}>Hide</AdminButton>}
                  {status !== "approved" && <AdminButton className="h-9 px-3" disabled={busy === r.id} onClick={() => void decide(r.id, "approved")}>Approve</AdminButton>}
                </div>
              </li>
            ))}
          </ul>
          {data && <Pagination table={{ total: data.total, page, pages: Math.ceil(data.total / data.pageSize), setPage }} />}
        </div>
      </Panel>
    </>
  );
}

/* ------------------------------ Messages ------------------------------ */

export function MessagesScreen() {
  const [status, setStatus] = useState<"new" | "handled">("new");
  const [page, setPage] = useState(1);
  const name = useProductName();
  const { data, error, loading, reload } = useRemote(`${status}:${page}`, () => inboxAction(status, page), ["inbox"]);
  const handle = async (id: string, done: boolean) => {
    await attempt(handleMessageAction(id, done));
    await reload();
  };
  const exportEmails = async () => {
    const res = await attempt(exportSubscribersAction());
    if (res) downloadCsv("newsletter.csv", [["Email", "Subscribed on"], ...res.data.map((r) => [r.email, storeDay(r.date)])]);
  };
  return (
    <>
      <AdminPageHeader title="Messages" description="From the contact form. Reply from your own mailbox, then mark the message as handled." />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
        <Panel>
          <Segmented label="Show" value={status} onChange={(v) => { setStatus(v); setPage(1); }} options={[{ value: "new", label: "New" }, { value: "handled", label: "Handled" }]} />
          <div className="mt-4" aria-busy={loading}>
            {error && <Notice tone="warning">{error}</Notice>}
            {!data && !error && <div className="h-40 animate-pulse rounded-lg bg-[#F2F2F2]" />}
            {data?.messages.length === 0 && <EmptyState title={status === "new" ? "No new messages" : "Nothing handled yet"} />}
            <ul className="divide-y divide-[#EAEAEA]">
              {data?.messages.map((m) => (
                <li key={m.id} className="py-4 text-sm">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span className="font-medium">{m.name}</span>
                    <a href={`mailto:${m.email}`} className="inline-flex items-center break-all underline underline-offset-2">{m.email}</a>
                    {m.phone && <a href={`tel:${m.phone}`} className="inline-flex items-center underline underline-offset-2">{m.phone}</a>}
                    <span className="ml-auto text-xs text-[#666]">{formatDateTime(m.date)}</span>
                  </div>
                  <p className="mt-1 text-xs text-[#666]">{[m.topic, m.orderNumber && `Order ${m.orderNumber}`].filter(Boolean).join(" · ")}</p>
                  <p className="mt-2 break-words whitespace-pre-line text-[#444]">{m.message}</p>
                  <AdminButton variant="outline" className="mt-3 h-9 px-3" onClick={() => void handle(m.id, status === "new")}>{status === "new" ? "Mark as handled" : "Move back to new"}</AdminButton>
                </li>
              ))}
            </ul>
            {data && <Pagination table={{ total: data.total, page, pages: Math.ceil(data.total / data.pageSize), setPage }} />}
          </div>
        </Panel>
        <div className="space-y-6">
          <Panel title="Newsletter">
            <p className="text-sm text-[#444]">{data ? `${data.subscribers.toLocaleString("en-IN")} ${data.subscribers === 1 ? "address" : "addresses"}` : "…"}</p>
            <AdminButton variant="outline" className="mt-4" disabled={!data?.subscribers} onClick={() => void exportEmails()}><Download /> Export CSV</AdminButton>
          </Panel>
          <Panel title="Waiting for stock">
            {data?.waiting.length === 0 && <p className="text-sm text-[#666]">Nobody is waiting.</p>}
            <ul className="space-y-2 text-sm">
              {data?.waiting.map((w) => (
                <li key={w.productId} className="flex justify-between gap-3">
                  <Link href={`/admin/products/${w.productId}`} className="truncate hover:underline touch:leading-[2.75rem]">{name(w.productId)}</Link>
                  <span className="tabular-nums">{w.count}</span>
                </li>
              ))}
            </ul>
          </Panel>
        </div>
      </div>
    </>
  );
}

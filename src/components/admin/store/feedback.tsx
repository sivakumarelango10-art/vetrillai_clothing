"use client";

import { Star } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { moderateReviewAction } from "@/server/actions/admin";
import type { AdminReview } from "@/server/admin-reads";
import { AdminButton, AdminPageHeader, Panel } from "../admin-ui";
import { useEditor } from "../cms/editor-store";
import { Segmented } from "../cms/fields";
import { EmptyState, Loading, Notice, Pagination, Pill } from "../cms/ui";
import { attempt } from "./live";
import { useRead } from "./read";

export function ReviewsScreen() {
  const [status, setStatus] = useState<AdminReview["status"]>("pending");
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState("");
  const products = useEditor((s) => s.content.catalog.products);
  const name = (id: string) => products.find((p) => p.id === id)?.name ?? "Deleted product";
  const { data, error, loading, reload } = useRead("reviews", { status, page }, ["inbox"]);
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
          {!data && !error && <Loading className="h-40" />}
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

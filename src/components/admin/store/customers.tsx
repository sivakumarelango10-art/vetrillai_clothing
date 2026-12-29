"use client";

import { Download } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Dialog, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { isStaff } from "@/lib/admin-sections";
import { downloadCsv } from "@/lib/csv";
import { formatDate, formatPrice, storeDay } from "@/lib/format";
import { exportSubscribersAction, setCustomerStatusAction } from "@/server/actions/admin";
import type { CustomerRow } from "@/types";
import { AdminLink } from "../access";
import { AdminButton, AdminPageHeader, Panel } from "../admin-ui";
import { AdminDialogContent, EmptyState, FilterSelect, formatDateTime, Loading, Notice, Pagination, Pill, ROW_LINK, SearchInput, TableWrap, Th } from "../cms/ui";
import { attempt, useDebounced } from "./live";
import { OrderPill } from "./order-dialog";
import { useRead } from "./read";

const AccountPill = ({ c }: { c: CustomerRow }) => (isStaff(c.role) ? <Pill tone="solid">{c.role === "developer" ? "Developer" : "Administrator"}</Pill> : c.status === "suspended" ? <Pill tone="danger">Suspended</Pill> : <Pill>Active</Pill>);

function CustomerDialog({ customer: c, onClose, onChanged }: { customer: CustomerRow; onClose: () => void; onChanged: () => Promise<void> }) {
  const { data, error } = useRead("customer", c.id, ["order"]);
  const [sure, setSure] = useState(false);
  const [busy, setBusy] = useState(false);
  const suspend = c.status === "active";
  const change = async () => {
    setBusy(true);
    const res = await attempt(setCustomerStatusAction(c.id, suspend ? "suspended" : "active"));
    if (res) toast.success(suspend ? "Account suspended" : "Account active again");
    await onChanged();
    setBusy(false);
    setSure(false);
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <AdminDialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="pr-6 text-lg font-semibold">{c.fullName || c.email}</DialogTitle>
          <DialogDescription className="text-sm break-words text-[#666]">
            {c.email}
            {c.phone && ` · ${c.phone}`}
          </DialogDescription>
        </DialogHeader>
        <dl className="grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
          <div><dt className="text-xs text-[#666]">Account</dt><dd className="mt-1"><AccountPill c={c} /></dd></div>
          <div><dt className="text-xs text-[#666]">Orders</dt><dd className="mt-1 font-medium tabular-nums">{c.orders}</dd></div>
          <div><dt className="text-xs text-[#666]">Spent</dt><dd className="mt-1 font-medium tabular-nums">{formatPrice(c.spent)}</dd></div>
          <div><dt className="text-xs text-[#666]">Last sign-in</dt><dd className="mt-1">{c.lastSignInAt ? formatDate(c.lastSignInAt) : "Never"}</dd></div>
        </dl>
        {error && <Notice tone="warning">{error}</Notice>}
        {!data && !error && <Loading className="h-40" />}
        {data && (
          <>
            {data.cities.length > 0 && <p className="text-sm text-[#666]">Delivers to {data.cities.join("; ")}</p>}
            <section>
              <h3 className="mb-2 text-sm font-semibold">Orders</h3>
              {data.orders.length === 0 && <p className="text-sm text-[#666]">No orders yet.</p>}
              <ul className="divide-y divide-[#EAEAEA] text-sm">
                {data.orders.map((o) => (
                  <li key={o.id} className="flex flex-wrap items-center gap-3 py-2">
                    <AdminLink href={`/admin/orders?open=${o.id}`} className="font-medium hover:underline" otherwise={<span className="font-medium">{o.number}</span>}>{o.number}</AdminLink>
                    <span className="text-[#666]">{formatDate(o.date)}</span>
                    <span className="ml-auto tabular-nums">{formatPrice(o.total)}</span>
                    <OrderPill order={o} />
                  </li>
                ))}
              </ul>
            </section>
            <section>
              <h3 className="mb-2 text-sm font-semibold">Recent activity</h3>
              {data.activity.length === 0 && <p className="text-sm text-[#666]">Nothing yet.</p>}
              <ul className="space-y-1.5 text-sm">
                {data.activity.map((a, i) => (
                  <li key={i} className="grid gap-x-3 sm:grid-cols-[170px_1fr]">
                    <span className="text-[#666]">{formatDateTime(a.at)}</span>
                    <span className="min-w-0 break-words">{a.text}</span>
                  </li>
                ))}
              </ul>
            </section>
          </>
        )}
        {!isStaff(c.role) && (
          <div className="space-y-3 border-t border-[#EAEAEA] pt-4">
            {sure && <p className="text-sm text-[#666]">{suspend ? "They are signed out and can't sign in or order until you lift this. Their orders stay." : "They can sign in and order again."}</p>}
            <div className="flex gap-2">
              {sure && <AdminButton type="button" variant="outline" disabled={busy} onClick={() => setSure(false)}>Cancel</AdminButton>}
              <AdminButton type="button" variant={sure && suspend ? "danger" : "outline"} disabled={busy} onClick={() => (sure ? void change() : setSure(true))}>
                {busy ? "Saving…" : suspend ? "Suspend account" : "Reactivate account"}
              </AdminButton>
            </div>
          </div>
        )}
      </AdminDialogContent>
    </Dialog>
  );
}

/** The addresses people left in the newsletter form. */
function NewsletterExport() {
  const { data: count } = useRead("subscribers", null);
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    const res = await attempt(exportSubscribersAction());
    if (res) downloadCsv("newsletter.csv", [["Email", "Subscribed on"], ...res.data.map((r) => [r.email, storeDay(r.date)])]);
    setBusy(false);
  };
  return (
    <AdminButton variant="outline" disabled={!count || busy} onClick={() => void save()}>
      <Download /> Newsletter emails{count !== null && ` (${count.toLocaleString("en-IN")})`}
    </AdminButton>
  );
}

export function CustomersScreen() {
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<"all" | "active" | "suspended">("all");
  const [sort, setSort] = useState<"newest" | "spent" | "orders" | "name">("newest");
  const [page, setPage] = useState(1);
  const [openId, setOpenId] = useState<string | null>(null);
  const search = useDebounced(q.trim());
  const { data, error, loading, reload } = useRead("customers", { search, status, sort, page }, ["customer", "order"]);
  const open = data?.rows.find((c) => c.id === openId);
  return (
    <>
      <AdminPageHeader title="Customers" description="Everyone with an account. Spending counts paid orders." actions={<NewsletterExport />} />
      <Panel>
        <div className="flex flex-wrap gap-2">
          <div className="min-w-56 flex-1">
            <SearchInput value={q} onChange={(v) => { setQ(v); setPage(1); }} placeholder="Search by name, email or phone" />
          </div>
          <FilterSelect label="Account status" value={status} onChange={(v) => { setStatus(v); setPage(1); }} options={[{ value: "all", label: "Any account" }, { value: "active", label: "Active" }, { value: "suspended", label: "Suspended" }]} />
          <FilterSelect label="Sort by" value={sort} onChange={(v) => { setSort(v); setPage(1); }} options={[{ value: "newest", label: "Newest first" }, { value: "spent", label: "Highest spending" }, { value: "orders", label: "Most orders" }, { value: "name", label: "Name" }]} />
        </div>
        <div className="mt-4" aria-busy={loading}>
          {error && <Notice tone="warning">{error}</Notice>}
          {!data && !error && <Loading className="h-64" />}
          {data && data.rows.length === 0 && <EmptyState title={search || status !== "all" ? "No customers match" : "No customers yet"} />}
          {data && data.rows.length > 0 && (
            <TableWrap minWidth={820}>
              <thead>
                <tr>
                  <Th>Customer</Th>
                  <Th>Phone</Th>
                  <Th>Orders</Th>
                  <Th>Spent</Th>
                  <Th>Joined</Th>
                  <Th>Account</Th>
                </tr>
              </thead>
              <tbody>
                {data.rows.map((c) => (
                  <tr key={c.id}>
                    <td>
                      <button type="button" onClick={() => setOpenId(c.id)} className={`min-h-9 text-left hover:underline ${ROW_LINK}`}>
                        <span className="block font-medium">{c.fullName || "No name yet"}</span>
                        <span className="text-xs break-all text-[#666]">{c.email}</span>
                      </button>
                    </td>
                    <td className={c.phone ? undefined : "max-sm:hidden"}>{c.phone || "—"}</td>
                    <td data-label="Orders" className="tabular-nums">{c.orders}</td>
                    <td data-label="Spent" className="tabular-nums">{formatPrice(c.spent)}</td>
                    <td data-label="Joined">{formatDate(c.createdAt)}</td>
                    <td><AccountPill c={c} /></td>
                  </tr>
                ))}
              </tbody>
            </TableWrap>
          )}
          {data && <Pagination table={{ total: data.total, page, pages: Math.ceil(data.total / data.pageSize), setPage }} />}
        </div>
      </Panel>
      {open && <CustomerDialog customer={open} onClose={() => setOpenId(null)} onChanged={reload} />}
    </>
  );
}

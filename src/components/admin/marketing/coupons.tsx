"use client";

import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { couponSchema, type SiteContent } from "@/cms/schema";
import { Dialog, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { formatPrice, storeDay } from "@/lib/format";
import { AdminButton, AdminPageHeader, Panel } from "../admin-ui";
import { useContentSlice } from "../cms/editor-store";
import { AdminSwitch, ainput, alabel } from "../cms/fields";
import { AdminDialogContent, ConfirmDialog, EmptyState, IconBtn, Pill, SearchInput, TableWrap, Th, useTable } from "../cms/ui";
import { NumberInput } from "../store/product-editor";

type Coupon = SiteContent["marketing"]["coupons"][number];
const BLANK: Coupon = { code: "", description: "", type: "percent", value: 10, minSubtotal: 0, active: true, usageCount: 0, maxDiscount: 0, usageLimit: 0, perUserLimit: 0, firstOrderOnly: false, expiresAt: "" };
const worth = (c: Coupon) => (c.type === "percent" ? `${c.value}% off` : c.type === "flat" ? `${formatPrice(c.value)} off` : "Free shipping");

function CouponDialog({ initial, taken, onClose, onSave }: { initial: Coupon; taken: string[]; onClose: () => void; onSave: (c: Coupon) => void }) {
  const [c, setC] = useState(initial);
  const [error, setError] = useState("");
  const submit = () => {
    const parsed = couponSchema.safeParse(c);
    if (!parsed.success) return setError(parsed.error.issues[0].message);
    if (taken.includes(c.code)) return setError("That code already exists.");
    if (c.type === "percent" && (c.value <= 0 || c.value > 100)) return setError("A percentage must be between 1 and 100.");
    if (c.type === "flat" && c.value <= 0) return setError("Enter the amount off.");
    if (!c.expiresAt) return setError("Choose an expiry date.");
    onSave(parsed.data);
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <AdminDialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-lg font-semibold">{initial.code ? `Edit ${initial.code}` : "New coupon"}</DialogTitle>
          <DialogDescription className="text-sm text-[#666]">Works after you publish. The server checks every code at checkout.</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <label className="block">
            <span className={alabel}>Code</span>
            <input autoFocus value={c.code} maxLength={24} onChange={(e) => setC({ ...c, code: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "") })} className={`${ainput} font-mono`} />
          </label>
          <label className="block">
            <span className={alabel}>Description</span>
            <input value={c.description} maxLength={120} onChange={(e) => setC({ ...c, description: e.target.value })} className={ainput} />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label>
              <span className={alabel}>Type</span>
              <select value={c.type} onChange={(e) => setC({ ...c, type: e.target.value as Coupon["type"] })} className={ainput}>
                <option value="percent">Percentage off</option>
                <option value="flat">Amount off</option>
                <option value="shipping">Free shipping</option>
              </select>
            </label>
            {c.type !== "shipping" && (
              <label>
                <span className={alabel}>{c.type === "percent" ? "Percent" : "Amount (₹)"}</span>
                <NumberInput value={c.value} onChange={(v) => setC({ ...c, value: v ?? 0 })} />
              </label>
            )}
            <label>
              <span className={alabel}>Minimum order (₹)</span>
              <NumberInput value={c.minSubtotal} onChange={(v) => setC({ ...c, minSubtotal: v ?? 0 })} />
            </label>
            <label>
              <span className={alabel}>Expires on</span>
              <input type="date" value={c.expiresAt} onChange={(e) => setC({ ...c, expiresAt: e.target.value })} className={ainput} />
            </label>
            {c.type === "percent" && (
              <label>
                <span className={alabel}>Largest discount (₹)</span>
                <NumberInput value={c.maxDiscount} onChange={(v) => setC({ ...c, maxDiscount: v ?? 0 })} />
              </label>
            )}
            <label>
              <span className={alabel}>Uses in total</span>
              <NumberInput value={c.usageLimit} step={1} onChange={(v) => setC({ ...c, usageLimit: Math.floor(v ?? 0) })} />
            </label>
            <label>
              <span className={alabel}>Uses per customer</span>
              <NumberInput value={c.perUserLimit} step={1} onChange={(v) => setC({ ...c, perUserLimit: Math.floor(v ?? 0) })} />
            </label>
          </div>
          <p className="text-xs text-[#666]">0 means no limit.</p>
          <div className="flex items-center justify-between gap-3 text-sm">
            <span>Only for a customer&apos;s first order</span>
            <AdminSwitch checked={c.firstOrderOnly} label="Only for a customer's first order" onChange={(firstOrderOnly) => setC({ ...c, firstOrderOnly })} />
          </div>
          {error && (
            <p role="alert" className="text-sm text-[#B42318]">
              {error}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <AdminButton type="button" variant="outline" onClick={onClose}>
              Cancel
            </AdminButton>
            <AdminButton type="submit">Save coupon</AdminButton>
          </div>
        </form>
      </AdminDialogContent>
    </Dialog>
  );
}

export function CouponsScreen() {
  const [marketing, setMarketing] = useContentSlice("marketing");
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<Coupon | null>(null);
  const [removing, setRemoving] = useState<Coupon | null>(null);
  const [today] = useState(() => storeDay());
  const list = marketing.coupons.filter((c) => `${c.code} ${c.description}`.toLowerCase().includes(q.trim().toLowerCase()));
  const table = useTable(list, { code: (c) => c.code, expires: (c) => c.expiresAt }, { key: "code" });
  const set = (coupons: Coupon[]) => setMarketing({ ...marketing, coupons });
  return (
    <>
      <AdminPageHeader
        title="Coupons"
        description="Discount codes customers enter in the bag or at checkout."
        actions={
          <AdminButton onClick={() => setEditing(BLANK)}>
            <Plus /> New coupon
          </AdminButton>
        }
      />
      <Panel>
        <SearchInput value={q} onChange={setQ} placeholder="Search coupons" />
        <div className="mt-4">
          {list.length === 0 ? (
            <EmptyState title="No coupons found" />
          ) : (
            <TableWrap>
              <thead>
                <tr>
                  <Th table={table} sort="code">Code</Th>
                  <Th>Discount</Th>
                  <Th>Minimum order</Th>
                  <Th table={table} sort="expires">Expires</Th>
                  <Th>Active</Th>
                  <Th />
                </tr>
              </thead>
              <tbody>
                {table.rows.map((c) => (
                  <tr key={c.code}>
                    <td>
                      <span className="font-mono font-medium">{c.code}</span>
                      <span className="block text-xs text-[#666]">{c.description}</span>
                    </td>
                    <td>{worth(c)}</td>
                    <td data-label="Minimum">{c.minSubtotal ? formatPrice(c.minSubtotal) : "None"}</td>
                    <td data-label="Expires">
                      {c.expiresAt} {c.expiresAt < today && <Pill>Expired</Pill>}
                    </td>
                    <td className="max-sm:flex">
                      <AdminSwitch checked={c.active} label={`${c.code} active`} onChange={(active) => set(marketing.coupons.map((x) => (x.code === c.code ? { ...x, active } : x)))} />
                    </td>
                    <td>
                      <div className="flex justify-end">
                        <IconBtn label={`Edit ${c.code}`} onClick={() => setEditing(c)}>
                          <Pencil />
                        </IconBtn>
                        <IconBtn danger label={`Delete ${c.code}`} onClick={() => setRemoving(c)}>
                          <Trash2 />
                        </IconBtn>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </TableWrap>
          )}
        </div>
      </Panel>
      {editing && (
        <CouponDialog
          initial={editing}
          taken={marketing.coupons.map((c) => c.code).filter((c) => c !== editing.code)}
          onClose={() => setEditing(null)}
          onSave={(next) => {
            const coupons = editing.code ? marketing.coupons.map((c) => (c.code === editing.code ? next : c)) : [next, ...marketing.coupons];
            // Campaigns point at the code, so follow a rename.
            setMarketing({ coupons, campaigns: marketing.campaigns.map((k) => (editing.code && k.couponCode === editing.code ? { ...k, couponCode: next.code } : k)) });
            setEditing(null);
          }}
        />
      )}
      <ConfirmDialog
        open={removing !== null}
        onClose={() => setRemoving(null)}
        onConfirm={() => {
          setMarketing({ coupons: marketing.coupons.filter((c) => c.code !== removing?.code), campaigns: marketing.campaigns.map((k) => (k.couponCode === removing?.code ? { ...k, couponCode: "" } : k)) });
          setRemoving(null);
        }}
        title={`Delete ${removing?.code}?`}
        confirmLabel="Delete coupon"
        danger
      >
        Customers can&apos;t use it any more after you publish.
      </ConfirmDialog>
    </>
  );
}

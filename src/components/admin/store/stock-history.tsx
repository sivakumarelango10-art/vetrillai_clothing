"use client";

import { useState } from "react";
import { Dialog, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { MOVEMENT_LABEL } from "@/lib/order-status";
import { AdminLink } from "../access";
import { AdminDialogContent, EmptyState, formatDateTime, Loading, Notice, Pagination } from "../cms/ui";
import { useRead } from "./read";

/** Every change to a product's stock: how many, why, for which order and by whom. */
export function StockHistory({ product, onClose }: { product: { id: string; name: string }; onClose: () => void }) {
  const [page, setPage] = useState(1);
  const { data, error } = useRead("stockHistory", { productId: product.id, page }, ["inventory"]);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <AdminDialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="pr-6 text-lg font-semibold">Stock history</DialogTitle>
          <DialogDescription className="text-sm text-[#666]">{product.name}, newest first</DialogDescription>
        </DialogHeader>
        {error && <Notice tone="warning">{error}</Notice>}
        {!data && !error && <Loading className="h-48" />}
        {data && data.rows.length === 0 && <EmptyState title="No changes yet" />}
        {data && data.rows.length > 0 && (
          <ul className="divide-y divide-[#EAEAEA] border-y border-[#EAEAEA]">
            {data.rows.map((m) => (
              <li key={m.id} className="flex items-start justify-between gap-4 py-3 text-sm">
                <span className="min-w-0">
                  <span className="block font-medium">
                    {m.option} · {MOVEMENT_LABEL[m.kind]}
                    {m.orderId && (
                      <AdminLink href={`/admin/orders?open=${m.orderId}`} className="ml-1 font-normal underline underline-offset-2" otherwise={<span className="font-normal"> {m.orderNumber}</span>}>
                        {m.orderNumber}
                      </AdminLink>
                    )}
                  </span>
                  <span className="block text-xs break-words text-[#666]">
                    {formatDateTime(m.date)} · {m.actor || "Automatic"}
                  </span>
                </span>
                <span className="shrink-0 text-right tabular-nums">
                  <span className="block font-semibold">
                    {m.change > 0 ? "+" : "−"}
                    {Math.abs(m.change)}
                  </span>
                  <span className="block text-xs text-[#666]">
                    {m.previous} → {m.quantity}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        )}
        {data && <Pagination table={{ total: data.total, page, pages: Math.ceil(data.total / data.pageSize), setPage }} />}
      </AdminDialogContent>
    </Dialog>
  );
}

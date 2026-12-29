"use client";

import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, ChevronsUpDown, GripVertical, Info, LoaderCircle, Search } from "lucide-react";
import { Reorder, useDragControls } from "motion/react";
import { useMemo, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { AdminButton } from "../admin-ui";

/* Shared building blocks for the admin (white / black, independent of the storefront theme). */

/* ------------------------------ Dialogs ------------------------------ */

/** Dialogs render in a portal outside .admin-theme, so the palette is applied again here. */
export function AdminDialogContent({ className, children, ...props }: React.ComponentProps<typeof DialogContent>) {
  return (
    <DialogContent className={cn("admin-theme max-w-[calc(100%-1.5rem)] rounded-xl !bg-white p-6 text-[#111] sm:max-w-md", className)} {...props}>
      {children}
    </DialogContent>
  );
}

export function ConfirmDialog({ open, onClose, onConfirm, title, children, confirmLabel = "Confirm", danger = false, busy = false }: { open: boolean; onClose: () => void; onConfirm: () => void; title: string; children?: React.ReactNode; confirmLabel?: string; danger?: boolean; busy?: boolean }) {
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <AdminDialogContent>
        <DialogHeader>
          <DialogTitle className="pr-6 text-lg font-semibold">{title}</DialogTitle>
          <DialogDescription className="text-sm leading-relaxed text-[#666]">{children}</DialogDescription>
        </DialogHeader>
        <div className="mt-2 flex justify-end gap-2">
          <AdminButton variant="outline" onClick={onClose}>
            Cancel
          </AdminButton>
          <AdminButton variant={danger ? "danger" : "primary"} disabled={busy} onClick={onConfirm}>
            {confirmLabel}
          </AdminButton>
        </div>
      </AdminDialogContent>
    </Dialog>
  );
}

/* ------------------------------ Small bits ------------------------------ */

export function IconBtn({ label, danger, className, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement> & { label: string; danger?: boolean }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cn("inline-flex size-9 shrink-0 items-center justify-center rounded-md text-[#666] transition-colors hover:bg-[#F2F2F2] hover:text-[#111] disabled:pointer-events-none disabled:opacity-30 [&_svg]:size-4", danger && "hover:bg-red-50 hover:text-[#B42318]", className)}
      {...props}
    />
  );
}

export function Pill({ tone = "muted", children }: { tone?: "solid" | "outline" | "muted" | "danger"; children: React.ReactNode }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-medium whitespace-nowrap",
        tone === "solid" && "bg-[#111] text-white",
        tone === "outline" && "border border-[#D6D6D6] text-[#111]",
        tone === "muted" && "bg-[#F2F2F2] text-[#555]",
        tone === "danger" && "bg-red-50 text-[#B42318]",
      )}
    >
      {children}
    </span>
  );
}

export function EmptyState({ title, children, action }: { title: string; children?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-xl border border-dashed border-[#D6D6D6] px-6 py-14 text-center">
      <p className="text-sm font-semibold">{title}</p>
      {children && <p className="mt-1.5 max-w-sm text-sm text-[#666]">{children}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

/** Holds the place of something that is still on its way, and says so. */
export function Loading({ children = "Loading", className }: { children?: string; className?: string }) {
  return (
    <div role="status" className={cn("flex items-center justify-center gap-2.5 rounded-xl bg-[#F2F2F2] p-4 text-sm text-[#666]", className)}>
      <LoaderCircle className="size-4 shrink-0 animate-spin motion-reduce:animate-none" aria-hidden /> {children}…
    </div>
  );
}

export function Notice({ children, tone = "info" }: { children: React.ReactNode; tone?: "info" | "warning" }) {
  return (
    <div className={cn("flex gap-3 rounded-xl border p-4 text-sm leading-relaxed", tone === "warning" ? "border-[#F0D9A8] bg-[#FFFAEB] text-[#6B4A00]" : "border-[#EAEAEA] bg-white text-[#444]")}>
      <Info className="mt-0.5 size-4 shrink-0" />
      <div>{children}</div>
    </div>
  );
}

export function SearchInput({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <label className="relative block flex-1">
      <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#888]" />
      <input type="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={placeholder} className="h-10 w-full rounded-lg border border-[#EAEAEA] bg-white pr-3 pl-9 text-sm outline-none focus:border-[#111]" />
    </label>
  );
}

export function FilterSelect<T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: { value: T; label: string }[]; label: string }) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value as T)} aria-label={label} className="h-10 max-w-full rounded-lg border border-[#EAEAEA] bg-white px-3 text-sm outline-none focus:border-[#111] max-sm:min-w-[45%] max-sm:flex-1 max-sm:px-2">
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

/* ------------------------------ Tables ------------------------------ */

export interface TableState<T> {
  rows: T[];
  total: number;
  page: number;
  pages: number;
  setPage: (n: number) => void;
  sortKey: string;
  desc: boolean;
  sortBy: (key: string) => void;
}

/** Client-side sorting and pagination over an already filtered list. */
export function useTable<T>(list: T[], sorters: Record<string, (row: T) => string | number>, initial: { key: string; desc?: boolean }, pageSize = 20): TableState<T> {
  const [sort, setSort] = useState({ key: initial.key, desc: Boolean(initial.desc) });
  const [page, setPage] = useState(1);
  const sorted = useMemo(() => {
    const get = sorters[sort.key];
    if (!get) return list;
    return [...list].sort((a, b) => {
      const x = get(a);
      const y = get(b);
      const d = typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y));
      return sort.desc ? -d : d;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- sorters are static per table
  }, [list, sort]);
  const pages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const current = Math.min(page, pages);
  return {
    rows: sorted.slice((current - 1) * pageSize, current * pageSize),
    total: sorted.length,
    page: current,
    pages,
    setPage,
    sortKey: sort.key,
    desc: sort.desc,
    sortBy: (key) => setSort((s) => ({ key, desc: s.key === key ? !s.desc : false })),
  };
}

export function Th<T>({ table, sort, children, className }: { table?: TableState<T>; sort?: string; children?: React.ReactNode; className?: string }) {
  const active = table && sort && table.sortKey === sort;
  const Icon = active ? (table.desc ? ArrowDown : ArrowUp) : ChevronsUpDown;
  return (
    <th scope="col" aria-sort={active ? (table.desc ? "descending" : "ascending") : undefined} className={cn("relative px-3 py-2.5 text-left text-xs font-medium text-[#666]", className)}>
      {table && sort ? (
        <button type="button" onClick={() => table.sortBy(sort)} className="inline-flex min-h-8 items-center gap-1 hover:text-[#111]">
          {children} <Icon className={cn("size-3", !active && "opacity-40")} />
        </button>
      ) : (
        (children ?? <span className="sr-only">Actions</span>)
      )}
    </th>
  );
}

/**
 * A table on wide screens. On phones each row becomes a card (see .stack-table in globals.css): the first cell is
 * its title, `data-label` names a cell that needs it, and ROW_LINK makes the whole card open the item.
 */
export function TableWrap({ children, minWidth = 720 }: { children: React.ReactNode; minWidth?: number }) {
  return (
    <div className="-mx-5 overflow-x-auto overscroll-x-contain px-2 sm:-mx-6 sm:px-3">
      <table className="stack-table w-full text-sm sm:min-w-(--table-width) [&_tbody_tr]:border-t [&_tbody_tr]:border-[#EAEAEA] [&_tbody_tr:hover]:bg-[#FAFAFA] [&_td]:px-3 [&_td]:py-2.5" style={{ "--table-width": `${minWidth}px` } as React.CSSProperties}>
        {children}
      </table>
    </div>
  );
}

export const ROW_LINK = "max-sm:after:absolute max-sm:after:inset-0 max-sm:after:content-['']";

export function Pagination({ table }: { table: Pick<TableState<unknown>, "total" | "page" | "pages" | "setPage"> }) {
  if (table.pages <= 1) return null;
  return (
    <nav aria-label="Pages" className="mt-4 flex items-center justify-between text-sm text-[#666]">
      <span>
        {table.total} items · page {table.page} of {table.pages}
      </span>
      <span className="flex gap-1">
        <IconBtn label="Previous page" disabled={table.page === 1} onClick={() => table.setPage(table.page - 1)}>
          <ChevronLeft />
        </IconBtn>
        <IconBtn label="Next page" disabled={table.page === table.pages} onClick={() => table.setPage(table.page + 1)}>
          <ChevronRight />
        </IconBtn>
      </span>
    </nav>
  );
}

/* --------------------------- Drag and drop --------------------------- */

function SortableRow({ id, label, index, count, move, children }: { id: string; label: string; index: number; count: number; move: (d: -1 | 1) => void; children: (handle: React.ReactNode) => React.ReactNode }) {
  const controls = useDragControls();
  const handle = (
    <button
      type="button"
      aria-label={`Reorder ${label}. Position ${index + 1} of ${count}. Use the arrow keys to move it.`}
      title="Drag to reorder"
      onPointerDown={(e) => controls.start(e)}
      onKeyDown={(e) => {
        if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
        e.preventDefault();
        move(e.key === "ArrowUp" ? -1 : 1);
      }}
      className="inline-flex h-9 w-7 shrink-0 cursor-grab touch-none items-center justify-center rounded text-[#999] hover:bg-[#F2F2F2] hover:text-[#111] active:cursor-grabbing"
    >
      <GripVertical className="size-4" />
    </button>
  );
  return (
    <Reorder.Item value={id} dragListener={false} dragControls={controls} transition={{ duration: 0.2 }} className="relative list-none">
      {children(handle)}
    </Reorder.Item>
  );
}

/** Vertical list that can be reordered by dragging the handle or with the arrow keys. */
export function SortableList<T>({ items, getId, getLabel, onChange, children, className }: { items: T[]; getId: (item: T) => string; getLabel: (item: T) => string; onChange: (items: T[]) => void; children: (item: T, handle: React.ReactNode, index: number) => React.ReactNode; className?: string }) {
  const ids = items.map(getId);
  const reorder = (next: string[]) => {
    const byId = new Map(items.map((i) => [getId(i), i]));
    onChange(next.map((id) => byId.get(id)).filter((i): i is T => i !== undefined));
  };
  const move = (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= ids.length) return;
    const next = [...ids];
    [next[i], next[j]] = [next[j], next[i]];
    reorder(next);
  };
  return (
    <Reorder.Group axis="y" values={ids} onReorder={reorder} className={cn("space-y-2", className)}>
      {items.map((item, i) => (
        <SortableRow key={ids[i]} id={ids[i]} label={getLabel(item)} index={i} count={ids.length} move={(d) => move(i, d)}>
          {(handle) => children(item, handle, i)}
        </SortableRow>
      ))}
    </Reorder.Group>
  );
}

export const slugify = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 80);

/** "name", "name-2", "name-3"… whichever isn't taken yet. */
export function uniqueSlug(base: string, taken: string[]) {
  const root = slugify(base) || "item";
  let slug = root;
  for (let n = 2; taken.includes(slug); n++) slug = `${root}-${n}`;
  return slug;
}

export { formatDateTime } from "@/lib/format";

"use client";

import { Minus, Plus, X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { toast } from "sonner";
import { sortSizes, withStock } from "@/cms/catalog";
import type { CmsProduct } from "@/cms/schema";
import { MAX_STOCK, MAX_VARIANTS, cleanStock, parseSizes, stockPerSize, withOptions } from "@/cms/sizes";
import { cn } from "@/lib/utils";
import { AdminButton } from "../admin-ui";
import { ainput } from "../cms/fields";
import { ConfirmDialog } from "../cms/ui";
import { useStock } from "./live";

/* Stock per size, used by Inventory and the product editor. */

type Patch = (p: Partial<CmsProduct>) => void;
type Variant = CmsProduct["variants"][number];

export const stockId = (p: Pick<CmsProduct, "id">, v?: Pick<Variant, "id">) => (v ? `${p.id}:${v.id}` : p.id);
const pieces = (n: number) => `${n.toLocaleString("en-IN")} ${n === 1 ? "piece" : "pieces"}`;

/**
 * − number +. Live stock saves by itself: shortly after the last click, or when the box is left.
 * A size that isn't published yet has no live stock; its starting number goes into the draft.
 */
export function StockStepper({ id, label, value, onDraft, onSaved, className }: { id: string; label: string; value: number; onDraft: (n: number) => void; onSaved?: () => void; className?: string }) {
  const { stock, setStock } = useStock();
  const live = id in stock;
  const current = live ? stock[id] : value;
  const [typed, setTyped] = useState<string | null>(null);
  const [state, setState] = useState<"idle" | "saving" | "failed">("idle");
  /** What still has to be saved. */
  const pending = useRef<string | null>(null);
  const busy = useRef(false);
  /** The number in the store as far as we know. A ref, because the last save can happen after the screen is gone. */
  const stored = useRef(current);
  useEffect(() => {
    stored.current = current;
  }, [current, stock]);
  const timer = useRef(0);
  const shown = typed ?? String(current);

  const done = () => {
    pending.current = null;
    setTyped(null);
    setState("idle");
  };
  const flush = async () => {
    window.clearTimeout(timer.current);
    const text = pending.current;
    if (busy.current || text === null) return;
    if (text === "" || Number(text) === stored.current) return done();
    busy.current = true;
    setState("saving");
    const result = await setStock(id, Number(text), stored);
    busy.current = false;
    if (result === "failed") return setState("failed");
    // Clicked on while it was saving: once more, from the number that is stored now.
    if (result === "saved" && pending.current !== text) {
      setState("idle");
      return later(50);
    }
    done();
    if (result === "saved") onSaved?.();
  };
  const latest = useRef(flush);
  useEffect(() => {
    latest.current = flush;
  });
  function later(ms: number) {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => void latest.current(), ms);
  }
  // Leaving the screen doesn't lose the last click.
  useEffect(() => () => void latest.current(), []);

  const change = (text: string, wait?: number) => {
    setTyped(text);
    if (!live) {
      if (text !== "") onDraft(Number(text));
      return;
    }
    if (wait === undefined) {
      // Typing takes over from a click that isn't saved yet; it is saved when the box is left.
      window.clearTimeout(timer.current);
      pending.current = null;
      return;
    }
    pending.current = text;
    later(wait);
  };
  const step = (by: number) => change(String(Math.min(MAX_STOCK, Math.max(0, Number(shown || current) + by))), 700);
  const leave = () => {
    if (typed === null) return;
    if (!live) return setTyped(null);
    pending.current = typed;
    void flush();
  };
  const button = "inline-flex w-9 shrink-0 items-center justify-center rounded-lg border border-[#EAEAEA] bg-white hover:border-[#111] disabled:pointer-events-none disabled:opacity-35 [&_svg]:size-3.5";
  return (
    <div className={className}>
      <div className="flex h-10 items-stretch gap-1.5 touch:h-11">
        <button type="button" className={button} aria-label={`One less: ${label}`} disabled={Number(shown || current) <= 0} onClick={() => step(-1)}>
          <Minus />
        </button>
        <input
          type="text"
          inputMode="numeric"
          autoComplete="off"
          value={shown}
          aria-label={label}
          aria-invalid={state === "failed"}
          onFocus={(e) => e.target.select()}
          onChange={(e) => change(cleanStock(e.target.value))}
          onBlur={leave}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              leave();
            }
            if (e.key === "ArrowUp" || e.key === "ArrowDown") {
              e.preventDefault();
              step(e.key === "ArrowUp" ? 1 : -1);
            }
          }}
          className={cn(ainput, "h-full min-w-0 flex-1 px-1 text-center font-medium tabular-nums")}
        />
        <button type="button" className={button} aria-label={`One more: ${label}`} disabled={Number(shown || current) >= MAX_STOCK} onClick={() => step(1)}>
          <Plus />
        </button>
      </div>
      {state === "failed" && (
        <p className="mt-1.5 flex items-center justify-between gap-2 text-xs text-[#B42318]">
          Not saved
          <button type="button" className="font-medium underline underline-offset-2 touch:min-h-11" onClick={() => void flush()}>
            Try again
          </button>
        </p>
      )}
      {state === "saving" && <p className="sr-only" role="status">Saving</p>}
    </div>
  );
}

/** In stock, nearly gone or gone. `low` is the low-stock limit of the badges. */
export function Availability({ n, low, live, className }: { n: number; low: number; live: boolean; className?: string }) {
  const tone = n <= 0 ? "bg-[#FEF3F2] text-[#B42318]" : !live ? "bg-[#F2F2F2] text-[#444]" : n < low ? "bg-[#FFFAEB] text-[#7A4D00]" : "bg-[#EDF8F1] text-[#17633A]";
  return <span className={cn("rounded-md px-2 py-1 text-center text-xs font-medium", tone, className)}>{n <= 0 ? "Out of stock" : !live ? `${n} once published` : n < low ? `Only ${n} left` : `${n} available`}</span>;
}

/** Adds sizes to the product: one, or several with commas. */
export function AddSize({ onAdd, autoFocus, onClose }: { onAdd: (sizes: string[]) => void; autoFocus?: boolean; onClose?: () => void }) {
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const errorId = useId();
  const add = () => {
    const { sizes, wrong } = parseSizes(text);
    if (wrong.length) return setError(`“${wrong[0]}” can't be a size. Use up to 10 letters or numbers.`);
    if (!sizes.length) return setError("Type a size first.");
    onAdd(sizes);
    setText("");
    setError("");
    onClose?.();
  };
  return (
    <div>
      <div className="flex gap-2">
        <input
          autoFocus={autoFocus}
          value={text}
          maxLength={120}
          aria-label="New size"
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : undefined}
          placeholder="Add size (e.g. S, M, L, XL, XXL, 32)"
          onChange={(e) => {
            setText(e.target.value);
            setError("");
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              add();
            }
            if (e.key === "Escape") onClose?.();
          }}
          className={ainput}
        />
        <AdminButton type="button" variant="outline" className="shrink-0" onClick={add}>
          <Plus /> Add size
        </AdminButton>
      </div>
      {error && <p id={errorId} role="alert" className="mt-1.5 text-xs text-[#B42318]">{error}</p>}
    </div>
  );
}

/** Until the live numbers are here nothing can be changed: a number typed now would go into the draft instead of the store. */
export function StockLoading() {
  const { error, refresh } = useStock();
  return error ? (
    <div role="alert" className="text-sm text-[#666]">
      <p>The stock can’t be shown right now. {error}</p>
      <AdminButton type="button" variant="outline" className="mt-3 h-9 px-3" onClick={() => void refresh()}>
        Try again
      </AdminButton>
    </div>
  ) : (
    <p role="status" className="text-sm text-[#666]">Loading the stock…</p>
  );
}

/** Everything a screen needs to show and change the sizes of one product. */
export function useSizes(product: CmsProduct, patch: Patch) {
  const { stock } = useStock();
  const [removing, setRemoving] = useState<string | null>(null);
  const now = withStock([product], stock)[0];
  const variants = product.variants;
  const rows = now.variants.map((v) => ({ variant: v, id: stockId(product, v), live: stockId(product, v) in stock, stock: v.stock }));
  const total = variants.length ? rows.reduce((n, r) => n + r.stock, 0) : now.stock;
  const apply = (next: Partial<Pick<CmsProduct, "sizes" | "colors">>) => patch(withOptions(product, next, now.stock));

  const add = (sizes: string[]) => {
    const fresh = sizes.filter((s) => !product.sizes.includes(s));
    if (!fresh.length) return void toast(`${sizes.join(", ")} ${sizes.length > 1 ? "are" : "is"} there already`);
    if ((product.sizes.length + fresh.length) * Math.max(1, product.colors.length) > MAX_VARIANTS) return void toast.error(`A product can have up to ${MAX_VARIANTS} sizes and colours together.`);
    apply({ sizes: [...product.sizes, ...fresh] });
  };
  const remove = (size: string) => {
    apply({ sizes: product.sizes.filter((s) => s !== size) });
    setRemoving(null);
  };
  const inSize = (size: string) => rows.filter((r) => r.variant.size === size).reduce((n, r) => n + r.stock, 0);
  return {
    rows,
    total,
    /** One number for all sizes, as it was before stock per size. */
    shared: variants.length === 0,
    apply,
    add,
    split: () => patch({ variants: stockPerSize(product, now.stock) }),
    setDraft: (id: string, n: number) => patch({ variants: variants.map((v) => (v.id === id ? { ...v, stock: n } : v)) }),
    /** A product in the store keeps at least one size. */
    canRemove: product.sizes.length > 1 || product.status === "draft",
    askRemove: (size: string) => (inSize(size) > 0 ? setRemoving(size) : remove(size)),
    dialog: (
      <ConfirmDialog open={removing !== null} onClose={() => setRemoving(null)} onConfirm={() => removing && remove(removing)} title={`Remove size ${removing ?? ""}?`} confirmLabel="Remove size" danger>
        {removing && `Its ${pieces(inSize(removing))} leave the store when you publish. Orders already placed don't change.`}
      </ConfirmDialog>
    ),
  };
}

export const RemoveSize = ({ size, onClick }: { size: string; onClick: () => void }) => (
  <button type="button" aria-label={`Remove size ${size}`} onClick={onClick} className="inline-flex size-7 items-center justify-center rounded-md text-[#666] hover:bg-[#EAEAEA] hover:text-[#111] touch:size-11 [&_svg]:size-3.5">
    <X />
  </button>
);

export const SizeChip = ({ children }: { children: React.ReactNode }) => <span className="inline-flex h-7 min-w-7 items-center justify-center rounded-md border border-[#D6D6D6] bg-white px-2 text-sm font-semibold">{children}</span>;

export const sizeList = (p: Pick<CmsProduct, "sizes">) => sortSizes(p.sizes).join(", ");
export { pieces };

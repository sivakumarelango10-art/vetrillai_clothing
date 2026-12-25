"use client";

import { useState } from "react";
import { AdminButton } from "../admin-ui";
import { ainput } from "../cms/fields";
import { cn } from "@/lib/utils";
import { useStock } from "./live";

/** Live quantity. Saved at once, without publishing. */
export function StockInput({ id, label }: { id: string; label: string }) {
  const { stock, setStock } = useStock();
  const live = stock[id];
  const [typed, setTyped] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const value = typed ?? String(live);
  const next = Number(value);
  const valid = value !== "" && Number.isInteger(next) && next >= 0 && next <= 100000;
  const changed = typed !== null && next !== live;
  const save = async () => {
    if (!valid || !changed || busy) return;
    setBusy(true);
    await setStock(id, next);
    setBusy(false);
    setTyped(null);
  };
  return (
    <span className="flex items-center gap-2">
      <input
        type="number"
        inputMode="numeric"
        min={0}
        step={1}
        value={value}
        disabled={busy}
        aria-label={label}
        aria-invalid={!valid}
        onChange={(e) => setTyped(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            void save();
          }
          if (e.key === "Escape") setTyped(null);
        }}
        className={cn(ainput, "h-9 w-24")}
      />
      {changed && (
        <AdminButton type="button" className="h-9 px-3" disabled={!valid || busy} onClick={() => void save()}>
          {busy ? "Saving…" : "Save"}
        </AdminButton>
      )}
    </span>
  );
}

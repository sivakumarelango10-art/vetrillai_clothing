"use client";

import { Ruler } from "lucide-react";
import { useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

const ROWS = [
  { size: "XS", bust: 32, waist: 26, hip: 35, length: 44 },
  { size: "S", bust: 34, waist: 28, hip: 37, length: 44 },
  { size: "M", bust: 36, waist: 30, hip: 39, length: 45 },
  { size: "L", bust: 38, waist: 32, hip: 41, length: 45 },
  { size: "XL", bust: 40, waist: 34, hip: 43, length: 46 },
  { size: "XXL", bust: 42, waist: 36, hip: 45, length: 46 },
];

export function SizeGuide({ highlight }: { highlight?: string }) {
  const [open, setOpen] = useState(false);
  const [unit, setUnit] = useState<"in" | "cm">("in");
  const conv = (v: number) => (unit === "in" ? v : Math.round(v * 2.54));
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="eyebrow -mr-2 inline-flex min-h-11 items-center gap-1.5 px-2 text-[11px] text-ink/70 hover:text-ink">
        <Ruler className="size-3.5" /> Size guide
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-[calc(100%-2rem)] rounded-none bg-ivory p-6 sm:max-w-xl sm:p-8">
          <DialogHeader>
            <DialogTitle className="font-display text-3xl font-medium">Size guide</DialogTitle>
            <DialogDescription>Garment-fit body measurements. Our model is 5&apos;4&quot; and wears size S. Between sizes? Size up for a relaxed fit.</DialogDescription>
          </DialogHeader>
          <div className="mt-2 inline-flex self-start border border-ink/15 p-0.5">
            {(["in", "cm"] as const).map((u) => (
              <button key={u} onClick={() => setUnit(u)} className={cn("px-4 py-1.5 text-xs tracking-widest uppercase transition-colors", unit === u ? "bg-ink text-ivory" : "text-ink/70")}>
                {u}
              </button>
            ))}
          </div>
          <div className="-mx-6 overflow-x-auto px-6 sm:mx-0 sm:px-0">
            <table className="w-full min-w-[420px] text-sm">
              <thead>
                <tr className="border-b border-ink/15 text-left">
                  {["Size", "Bust", "Waist", "Hip", "Length"].map((h) => (
                    <th key={h} className="eyebrow py-3 pr-4 font-medium text-taupe">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {ROWS.map((r) => (
                  <tr key={r.size} className={cn("border-b border-ink/8 transition-colors", highlight === r.size && "bg-sand")}>
                    <td className="py-3 pr-4 font-medium">{r.size}</td>
                    <td className="py-3 pr-4 tabular-nums">{conv(r.bust)}</td>
                    <td className="py-3 pr-4 tabular-nums">{conv(r.waist)}</td>
                    <td className="py-3 pr-4 tabular-nums">{conv(r.hip)}</td>
                    <td className="py-3 pr-4 tabular-nums">{conv(r.length)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs leading-relaxed text-taupe">How to measure: bust at the fullest point, waist at the natural waistline, hip at the widest point. Measurements are a guide and may vary by ±0.5&quot;.</p>
        </DialogContent>
      </Dialog>
    </>
  );
}

"use client";

import { Minus, Plus } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { limitText, orderable } from "@/lib/quantity";
import { cn } from "@/lib/utils";

const say = (message: string) => toast.error(message, { id: "quantity" });

/**
 * Minus, a number to type in, and plus. Goes from 1 to what is in stock (at most 10), whichever way
 * the number is entered. The server checks it again.
 */
export function QuantityStepper({ value, onChange, available, message, size = "md", label = "Quantity", disabled = false }: { value: number; onChange: (v: number) => void; available: number; /** Instead of the usual "Only 3 pieces available." */ message?: string; size?: "sm" | "md"; label?: string; disabled?: boolean }) {
  // What is being typed, while it isn't a quantity yet (empty, or 0).
  const [draft, setDraft] = useState<string | null>(null);
  const max = Math.max(1, orderable(available));
  const limit = message ?? limitText(available);

  const type = (raw: string) => {
    if (!/^\d*$/.test(raw)) return void say("Enter a whole number, without points or signs.");
    if (!Number(raw)) return setDraft(raw);
    setDraft(null);
    if (Number(raw) > max) say(limit);
    onChange(Math.min(Number(raw), max));
  };
  const leave = () => {
    if (draft !== null) say("The smallest quantity is 1.");
    setDraft(null);
  };

  const button = cn("flex h-full items-center justify-center text-ink/70 transition-colors hover:text-ink disabled:pointer-events-none disabled:opacity-30", size === "sm" ? "w-10 touch:w-11" : "w-11");
  return (
    <div className={cn("inline-flex shrink-0 items-center border border-ink/15 focus-within:border-ink", size === "sm" ? "h-10 touch:h-11" : "h-12")} role="group" aria-label={label}>
      <button type="button" className={button} onClick={() => onChange(Math.max(1, Math.min(value - 1, max)))} disabled={disabled || value <= 1} aria-label="Decrease quantity">
        <Minus className="size-3.5" />
      </button>
      <input
        type="text"
        inputMode="numeric"
        autoComplete="off"
        maxLength={3}
        aria-label={label}
        value={draft ?? value}
        disabled={disabled}
        onChange={(e) => type(e.target.value)}
        onFocus={(e) => e.target.select()}
        onBlur={leave}
        onKeyDown={(e) => {
          // In the checkout form, Enter must not place the order.
          if (e.key !== "Enter") return;
          e.preventDefault();
          e.currentTarget.blur();
        }}
        className={cn("h-full min-w-0 bg-transparent text-center text-sm tabular-nums outline-none disabled:opacity-40 touch:text-base", size === "sm" ? "w-7" : "w-9")}
      />
      <button type="button" className={button} onClick={() => onChange(Math.min(value + 1, max))} disabled={disabled || value >= max} aria-label="Increase quantity">
        <Plus className="size-3.5" />
      </button>
    </div>
  );
}

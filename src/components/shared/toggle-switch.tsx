"use client";

import { motion } from "motion/react";
import { cn } from "@/lib/utils";

/** Accessible on/off switch with a 44px hit area around a compact track. */
export function ToggleSwitch({ checked, onChange, label, className }: { checked: boolean; onChange: (v: boolean) => void; label: string; className?: string }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)} className={cn("-m-2.5 inline-flex shrink-0 items-center justify-center p-2.5", className)}>
      <span className={cn("relative block h-6 w-11 rounded-full transition-colors duration-300", checked ? "bg-olive" : "bg-ink/20")}>
        <motion.span layout transition={{ type: "spring", stiffness: 500, damping: 32 }} className={cn("absolute top-1 size-4 rounded-full bg-ivory shadow", checked ? "right-1" : "left-1")} />
      </span>
    </button>
  );
}

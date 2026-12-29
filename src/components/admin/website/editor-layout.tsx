"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import { PreviewFrame } from "../cms/preview-frame";

/** Two panes: controls on the left, the live storefront on the right. Tabs on small screens. */
export function EditorLayout({ children, path, scrollTo, onSelect, view, onViewChange }: { children: React.ReactNode; path: string; scrollTo?: string | null; onSelect?: (id: string) => void; view?: "edit" | "preview"; onViewChange?: (v: "edit" | "preview") => void }) {
  const [own, setOwn] = useState<"edit" | "preview">("edit");
  const tab = view ?? own;
  const setTab = onViewChange ?? setOwn;
  return (
    <div className="flex h-[calc(100dvh-5.5rem-var(--status-h,0px))] min-h-[480px] flex-col gap-3 sm:h-[calc(100dvh-6rem-var(--status-h,0px))]">
      <div role="tablist" aria-label="Editor view" className="grid grid-cols-2 gap-1 rounded-lg bg-[#EAEAEA] p-1 lg:hidden">
        {(["edit", "preview"] as const).map((t) => (
          <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={cn("h-9 rounded-md text-sm font-medium capitalize", tab === t ? "bg-[#111] text-white" : "text-[#444]")}>
            {t}
          </button>
        ))}
      </div>
      <div className="grid min-h-0 flex-1 gap-4 lg:grid-cols-[minmax(340px,400px)_minmax(0,1fr)]">
        <div className={cn("relative flex min-h-0 flex-col overflow-hidden rounded-xl border border-[#EAEAEA] bg-white", tab !== "edit" && "max-lg:hidden")}>{children}</div>
        <PreviewFrame path={path} scrollTo={scrollTo} onSelect={onSelect} className={cn(tab !== "preview" && "max-lg:hidden")} />
      </div>
    </div>
  );
}

export function PaneHeader({ title, description, actions }: { title: string; description?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3 border-b border-[#EAEAEA] px-4 py-3">
      <div className="min-w-0">
        <h1 className="truncate text-base font-semibold">{title}</h1>
        {description && <div className="mt-0.5 text-xs text-[#666]">{description}</div>}
      </div>
      {actions}
    </div>
  );
}

export function Tabs<T extends string>({ value, options, onChange, label }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div role="tablist" aria-label={label} className="flex shrink-0 gap-1 overflow-x-auto border-b border-[#EAEAEA] px-2">
      {options.map((o) => (
        <button key={o.value} type="button" role="tab" aria-selected={value === o.value} onClick={() => onChange(o.value)} className={cn("-mb-px min-h-11 shrink-0 border-b-2 px-3 text-[13px] font-medium whitespace-nowrap", value === o.value ? "border-[#111] text-[#111]" : "border-transparent text-[#666] hover:text-[#111]")}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

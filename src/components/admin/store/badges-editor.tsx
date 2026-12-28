"use client";

import type { Field } from "@/cms/fields";
import type { BadgeSettings } from "@/cms/schema";
import { cn } from "@/lib/utils";
import { Panel } from "../admin-ui";
import { useContentSlice } from "../cms/editor-store";
import { FieldList } from "../cms/fields";
import { SettingsScreen } from "../content/settings-form";

const KINDS: { key: keyof BadgeSettings["styles"]; label: string; rule: string; sample?: Record<string, string> }[] = [
  { key: "sold_out", label: "Out of stock", rule: "Automatic when no pieces are left." },
  { key: "sale", label: "Sale", rule: "Automatic when the sale price is lower. {percent} becomes the discount.", sample: { percent: "20" } },
  { key: "limited", label: "Limited edition", rule: "Switched on per product." },
  { key: "exclusive", label: "Exclusive", rule: "Switched on per product." },
  { key: "new", label: "New arrival", rule: "Switched on per product, or automatic for recent products (see below)." },
  { key: "trending", label: "Trending", rule: "Switched on per product." },
  { key: "bestseller", label: "Bestseller", rule: "Switched on per product." },
  { key: "low_stock", label: "Low stock", rule: "Automatic below the low-stock limit. {stock} becomes the number left.", sample: { stock: "3" } },
];

const GENERAL: Field[] = [
  { kind: "segmented", key: "position", label: "Position on the photo", options: [{ value: "top-left", label: "Top left" }, { value: "top-right", label: "Top right" }, { value: "bottom-left", label: "Bottom left" }] },
  { kind: "segmented", key: "shape", label: "Shape", options: [{ value: "square", label: "Square" }, { value: "pill", label: "Pill" }] },
  { kind: "range", key: "maxOnCard", label: "Most badges on one card", min: 1, max: 4 },
  { kind: "number", key: "lowStockThreshold", label: "Low stock when fewer than", help: "All sizes of a product together. Decides the badge in the store.", min: 1, max: 50, unit: "pieces" },
  { kind: "number", key: "lowStockPerSize", label: "One size is low when fewer than", help: "For the dashboard and Inventory only.", min: 1, max: 50, unit: "pieces" },
  { kind: "number", key: "autoNewDays", label: "Mark products as new for (days)", help: "Counted from the day the product was added. 0 turns this off.", min: 0, max: 365 },
];

export function BadgesEditor() {
  const [badges, setBadges] = useContentSlice("badges");
  return (
    <SettingsScreen title="Product badges" description="Labels on product photos. Switch them on per product in the product editor.">
      <Panel title="General">
        <FieldList fields={GENERAL} value={badges as unknown as Record<string, unknown>} onChange={(v) => setBadges(v as unknown as BadgeSettings)} />
      </Panel>
      {KINDS.map((k) => {
        const b = badges.styles[k.key];
        const label = Object.entries(k.sample ?? {}).reduce((t, [n, v]) => t.replace(`{${n}}`, v), b.text);
        return (
          <Panel
            key={k.key}
            title={k.label}
            action={
              <span className={cn("border border-black/10 px-2.5 py-1 text-[11px] font-medium", badges.shape === "pill" && "rounded-full", !b.enabled && "opacity-40")} style={{ background: b.bg, color: b.fg }}>
                {label}
              </span>
            }
          >
            <p className="-mt-3 mb-4 text-xs text-[#666]">{k.rule}</p>
            <FieldList
              className="grid gap-4 space-y-0 sm:grid-cols-2"
              fields={[
                { kind: "toggle", key: "enabled", label: "Show this badge" },
                { kind: "text", key: "text", label: "Text", max: 30 },
                { kind: "color", key: "bg", label: "Background" },
                { kind: "color", key: "fg", label: "Text colour" },
              ]}
              value={b as unknown as Record<string, unknown>}
              onChange={(v) => setBadges({ ...badges, styles: { ...badges.styles, [k.key]: v } } as BadgeSettings)}
            />
          </Panel>
        );
      })}
    </SettingsScreen>
  );
}

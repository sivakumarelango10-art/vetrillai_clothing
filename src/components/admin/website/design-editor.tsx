"use client";

import { RotateCcw } from "lucide-react";
import { useState } from "react";
import type { Field } from "@/cms/fields";
import { FONT_KEYS, FONT_LABELS, THEME_PRESETS, themeSchema, type ThemeSettings } from "@/cms/schema";
import { cn } from "@/lib/utils";
import { AdminButton } from "../admin-ui";
import { useContentSlice } from "../cms/editor-store";
import { FieldList } from "../cms/fields";
import { ConfirmDialog, Notice } from "../cms/ui";
import { EditorLayout, PaneHeader, Tabs } from "./editor-layout";

type Colors = ThemeSettings["colors"];
const DEFAULTS = themeSchema.parse({});

const color = (key: keyof Colors, label: string): Field => ({ kind: "color", key, label });
const COLOR_FIELDS: Field[] = [
  { kind: "group", label: "Brand", fields: [color("primary", "Primary"), color("secondary", "Secondary"), color("accent", "Accent"), color("sale", "Sale price & sale label")] },
  { kind: "group", label: "Page", fields: [color("background", "Background"), color("surface", "Cards & panels"), color("muted", "Soft background"), color("border", "Borders")] },
  { kind: "group", label: "Text", fields: [color("heading", "Headings"), color("text", "Body text"), color("mutedText", "Secondary text")] },
  { kind: "group", label: "Buttons & footer", fields: [color("buttonBg", "Button background"), color("buttonText", "Button text"), color("footerBg", "Footer background"), color("footerText", "Footer text")] },
];

const fonts = FONT_KEYS.map((k) => ({ value: k, label: `${FONT_LABELS[k].label} (${FONT_LABELS[k].kind})` }));
const TYPE_FIELDS: Field[] = [
  { kind: "group", label: "Fonts", fields: [
    { kind: "select", key: "headingFont", label: "Headings", options: fonts },
    { kind: "select", key: "bodyFont", label: "Body text", options: fonts },
    { kind: "select", key: "navFont", label: "Navigation", options: fonts },
    { kind: "select", key: "productFont", label: "Product names", options: fonts },
    { kind: "select", key: "buttonFont", label: "Buttons", options: fonts },
  ] },
  { kind: "group", label: "Size & weight", fields: [
    { kind: "range", key: "headingScale", label: "Heading size", min: 0.75, max: 1.35, step: 0.05, unit: "×" },
    { kind: "range", key: "headingWeight", label: "Heading weight", min: 300, max: 700, step: 100 },
    { kind: "range", key: "bodySize", label: "Body text size", min: 13, max: 19, step: 0.5, unit: "px" },
    { kind: "range", key: "lineHeight", label: "Body line height", min: 1.3, max: 2, step: 0.05 },
  ] },
  { kind: "group", label: "Letter spacing", fields: [
    { kind: "range", key: "headingTracking", label: "Headings", min: -0.05, max: 0.08, step: 0.005, unit: "em" },
    { kind: "range", key: "navTracking", label: "Navigation", min: 0, max: 0.3, step: 0.01, unit: "em" },
    { kind: "range", key: "buttonTracking", label: "Buttons", min: 0, max: 0.3, step: 0.01, unit: "em" },
    { kind: "toggle", key: "uppercaseButtons", label: "Capital letters on buttons" },
  ] },
];

const LAYOUT_FIELDS: Field[] = [
  { kind: "group", label: "Page", fields: [
    { kind: "range", key: "containerWidth", label: "Content width", min: 1080, max: 1920, step: 20, unit: "px" },
    { kind: "segmented", key: "sectionSpacing", label: "Space between sections", options: [{ value: "compact", label: "Compact" }, { value: "comfortable", label: "Comfortable" }, { value: "spacious", label: "Spacious" }] },
    { kind: "range", key: "headerHeightDesktop", label: "Header height · desktop", min: 56, max: 110, unit: "px" },
    { kind: "range", key: "headerHeightMobile", label: "Header height · mobile", min: 48, max: 80, unit: "px" },
  ] },
  { kind: "group", label: "Products", fields: [
    { kind: "segmented", key: "gridColumnsDesktop", label: "Columns · desktop", options: [{ value: 3, label: "3" }, { value: 4, label: "4" }] },
    { kind: "segmented", key: "gridColumnsMobile", label: "Columns · mobile", options: [{ value: 1, label: "1" }, { value: 2, label: "2" }] },
    { kind: "segmented", key: "cardStyle", label: "Card style", options: [{ value: "minimal", label: "Minimal" }, { value: "bordered", label: "Bordered" }, { value: "elevated", label: "Elevated" }] },
    { kind: "select", key: "imageRatio", label: "Product image shape", options: [{ value: "3/4", label: "Portrait 3:4" }, { value: "4/5", label: "Portrait 4:5" }, { value: "2/3", label: "Tall 2:3" }, { value: "1/1", label: "Square" }] },
  ] },
  { kind: "group", label: "Shape", fields: [
    { kind: "segmented", key: "buttonShape", label: "Buttons", options: [{ value: "square", label: "Square" }, { value: "rounded", label: "Rounded" }, { value: "pill", label: "Pill" }] },
    { kind: "range", key: "radius", label: "Corner radius", min: 0, max: 24, unit: "px" },
  ] },
  { kind: "group", label: "Effects", fields: [
    { kind: "toggle", key: "grain", label: "Film grain texture" },
    { kind: "toggle", key: "customCursor", label: "Custom cursor on desktop" },
    { kind: "toggle", key: "introAnimation", label: "Opening animation on the first visit" },
  ] },
];

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a: string, b: string) {
  const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
}

/** Pairs customers must be able to read. */
function weakPairs(c: Colors) {
  return (
    [
      ["Body text on the background", c.text, c.background],
      ["Headings on the background", c.heading, c.background],
      ["Secondary text on the background", c.mutedText, c.background],
      ["Button text on buttons", c.buttonText, c.buttonBg],
      ["Footer text on the footer", c.footerText, c.footerBg],
    ] as const
  ).filter(([, fg, bg]) => contrast(fg, bg) < 4.5);
}

type Tab = "colors" | "typography" | "layout";

export function DesignEditor() {
  const [theme, setTheme] = useContentSlice("theme");
  const [tab, setTab] = useState<Tab>("colors");
  const [resetting, setResetting] = useState(false);
  const weak = weakPairs(theme.colors);
  const fields = { colors: COLOR_FIELDS, typography: TYPE_FIELDS, layout: LAYOUT_FIELDS }[tab];
  return (
    <EditorLayout path="/">
      <PaneHeader
        title="Design settings"
        description="Changes the store only. The admin keeps its own look."
        actions={
          <AdminButton variant="outline" className="h-9 shrink-0 px-3" onClick={() => setResetting(true)}>
            <RotateCcw /> Defaults
          </AdminButton>
        }
      />
      <Tabs label="Design settings" value={tab} onChange={setTab} options={[{ value: "colors", label: "Colours" }, { value: "typography", label: "Typography" }, { value: "layout", label: "Layout" }]} />
      <div className="flex-1 space-y-4 overflow-y-auto overscroll-contain p-4">
        {tab === "colors" && (
          <>
            <div>
              <p className="mb-2 text-[13px] font-medium">Colour presets</p>
              <div className="grid grid-cols-2 gap-2">
                {THEME_PRESETS.map((p) => {
                  const colors = { ...DEFAULTS.colors, ...p.colors };
                  const active = JSON.stringify(colors) === JSON.stringify({ ...DEFAULTS.colors, ...theme.colors });
                  return (
                    <button key={p.name} type="button" aria-pressed={active} onClick={() => setTheme({ ...theme, colors })} className={cn("rounded-lg border p-2.5 text-left text-xs font-medium", active ? "border-[#111]" : "border-[#EAEAEA] hover:border-[#111]")}>
                      <span className="mb-2 flex overflow-hidden rounded border border-black/5">
                        {[colors.background, colors.primary, colors.accent, colors.text].map((c, i) => (
                          <span key={i} className="h-6 flex-1" style={{ background: c }} />
                        ))}
                      </span>
                      {p.name}
                    </button>
                  );
                })}
              </div>
            </div>
            {weak.length > 0 && (
              <Notice tone="warning">
                <p className="font-medium">Hard to read for some customers:</p>
                <ul className="mt-1 list-disc pl-4">
                  {weak.map(([name, fg, bg]) => (
                    <li key={name}>
                      {name} ({contrast(fg, bg).toFixed(1)}:1, aim for 4.5:1)
                    </li>
                  ))}
                </ul>
              </Notice>
            )}
          </>
        )}
        <FieldList key={tab} fields={fields} value={theme[tab] as unknown as Record<string, unknown>} onChange={(v) => setTheme({ ...theme, [tab]: v } as ThemeSettings)} />
      </div>
      <ConfirmDialog
        open={resetting}
        onClose={() => setResetting(false)}
        onConfirm={() => {
          setTheme(DEFAULTS);
          setResetting(false);
        }}
        title="Restore the original design?"
        confirmLabel="Restore defaults"
      >
        Colours, typography and layout go back to the original Vetrillai look in the draft. Your pages and products stay as they are.
      </ConfirmDialog>
    </EditorLayout>
  );
}

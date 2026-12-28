"use client";

import { useState } from "react";
import type { Field } from "@/cms/fields";
import { newId, type HeaderSettings } from "@/cms/schema";
import { useAccess } from "../access";
import { useContentSlice } from "../cms/editor-store";
import { FieldList } from "../cms/fields";
import { EditorLayout, PaneHeader, Tabs } from "./editor-layout";

export const ANNOUNCEMENT_FIELDS: Field[] = [
  { kind: "toggle", key: "announcementBar.enabled", label: "Show the announcement bar" },
  {
    kind: "list",
    key: "announcementBar.messages",
    label: "Messages",
    itemLabel: "Message",
    titleKey: "text",
    max: 10,
    help: "Several messages rotate. Live campaigns with an announcement are added in front automatically.",
    create: () => ({ id: newId("msg"), text: "New message", href: "", startsAt: "", endsAt: "" }),
    fields: [
      { kind: "text", key: "text", label: "Message", max: 140 },
      { kind: "url", key: "href", label: "Link (optional)" },
      { kind: "datetime", key: "startsAt", label: "Show from (optional)" },
      { kind: "datetime", key: "endsAt", label: "Hide after (optional)" },
    ],
  },
  { kind: "range", key: "announcementBar.rotateSeconds", label: "Change message every", min: 2, max: 20, unit: "s" },
  { kind: "color", key: "announcementBar.background", label: "Bar background", allowEmpty: true },
  { kind: "color", key: "announcementBar.textColor", label: "Bar text colour", allowEmpty: true },
];

const hasChildren = (v: Record<string, unknown>) => v.type === "dropdown" || v.type === "mega";

const TABS: Record<"logo" | "menu" | "bar" | "mobile", Field[]> = {
  logo: [
    { kind: "image", key: "logo", label: "Logo", aspect: "16/9", help: "PNG or WebP with a transparent background works best." },
    { kind: "image", key: "mobileLogo", label: "Mobile logo (optional)", aspect: "16/9", help: "Empty uses the main logo." },
    { kind: "text", key: "logoAlt", label: "Logo description (for accessibility)", max: 80 },
    { kind: "range", key: "logoWidthDesktop", label: "Logo width · desktop", min: 80, max: 360, unit: "px" },
    { kind: "range", key: "logoWidthMobile", label: "Logo width · mobile", min: 60, max: 240, unit: "px" },
    { kind: "segmented", key: "layout", label: "Logo position", options: [{ value: "logo-center", label: "Center" }, { value: "logo-left", label: "Left" }] },
    { kind: "color", key: "background", label: "Header background", allowEmpty: true },
    { kind: "color", key: "textColor", label: "Header text colour", allowEmpty: true },
    { kind: "toggle", key: "sticky", label: "Keep the header visible while scrolling" },
    { kind: "toggle", key: "hideOnScroll", label: "Hide when scrolling down, show when scrolling up", when: (v) => v.sticky === true },
    {
      kind: "group",
      label: "Icons",
      fields: [
        { kind: "toggle", key: "icons.search", label: "Search" },
        { kind: "toggle", key: "icons.account", label: "Account" },
        { kind: "toggle", key: "icons.wishlist", label: "Wishlist" },
        { kind: "toggle", key: "icons.cart", label: "Bag" },
      ],
    },
  ],
  menu: [
    { kind: "segmented", key: "navAlignment", label: "Menu alignment", options: [{ value: "left", label: "Left" }, { value: "center", label: "Center" }, { value: "right", label: "Right" }], when: (v) => v.layout === "logo-left" },
    {
      kind: "list",
      key: "navigation",
      label: "Menu items",
      itemLabel: "Menu item",
      titleKey: "label",
      max: 12,
      create: () => ({ id: newId("nav"), label: "New link", href: "/shop", visible: true, type: "link", external: false, children: [], megaCollections: [] }),
      fields: [
        { kind: "text", key: "label", label: "Label", max: 60 },
        { kind: "url", key: "href", label: "Link" },
        { kind: "toggle", key: "visible", label: "Show in the menu" },
        { kind: "segmented", key: "type", label: "Opens as", options: [{ value: "link", label: "Link" }, { value: "dropdown", label: "Dropdown" }, { value: "mega", label: "Mega menu" }] },
        { kind: "toggle", key: "external", label: "Open in a new tab" },
        {
          kind: "list",
          key: "children",
          label: "Links inside",
          itemLabel: "Link",
          titleKey: "label",
          max: 20,
          when: hasChildren,
          create: () => ({ id: newId("nav"), label: "New link", href: "/shop", visible: true }),
          fields: [
            { kind: "text", key: "label", label: "Label", max: 60 },
            { kind: "url", key: "href", label: "Link" },
            { kind: "toggle", key: "visible", label: "Show" },
          ],
        },
        { kind: "collections", key: "megaCollections", label: "Collection images in the mega menu (up to 4)", when: (v) => v.type === "mega" },
      ],
    },
  ],
  bar: ANNOUNCEMENT_FIELDS,
  mobile: [
    { kind: "toggle", key: "mobileMenu.showSearch", label: "Show search" },
    { kind: "toggle", key: "mobileMenu.showCategories", label: "Show categories" },
    { kind: "text", key: "mobileMenu.tagline", label: "Tagline at the bottom", max: 80 },
  ],
};

export function HeaderEditor({ initialTab = "logo" }: { initialTab?: keyof typeof TABS }) {
  const [header, setHeader] = useContentSlice("header");
  const { can } = useAccess();
  // Announcements have their own screen in the menu too, so each half follows its own section.
  const tabs = [
    { value: "logo" as const, label: "Logo & style" },
    { value: "menu" as const, label: "Menu" },
    { value: "bar" as const, label: "Announcements" },
    { value: "mobile" as const, label: "Mobile menu" },
  ].filter((t) => can(t.value === "bar" ? "/admin/marketing/announcements" : "/admin/website/header"));
  const [chosen, setTab] = useState<keyof typeof TABS>(initialTab);
  const tab = tabs.some((t) => t.value === chosen) ? chosen : initialTab;
  return (
    <EditorLayout path="/">
      <PaneHeader title={initialTab === "bar" ? "Announcement bar" : "Header & navigation"} description="Shown on every page." />
      {tabs.length > 1 && <Tabs label="Header settings" value={tab} onChange={setTab} options={tabs} />}
      <div className="flex-1 overflow-y-auto overscroll-contain p-4">
        <FieldList key={tab} fields={TABS[tab]} value={header as unknown as Record<string, unknown>} onChange={(v) => setHeader(v as unknown as HeaderSettings)} />
      </div>
    </EditorLayout>
  );
}

"use client";

import { useState } from "react";
import type { Field } from "@/cms/fields";
import { SOCIAL_PLATFORMS, newId, type FooterSettings } from "@/cms/schema";
import { useContentSlice } from "../cms/editor-store";
import { FieldList } from "../cms/fields";
import { EditorLayout, PaneHeader, Tabs } from "./editor-layout";

const linkFields: Field[] = [
  { kind: "text", key: "label", label: "Label", max: 60 },
  { kind: "url", key: "href", label: "Link" },
];
const createLink = () => ({ id: newId("lnk"), label: "New link", href: "/shop" });
const platformName = (p: string) => (p === "x" ? "X" : p === "youtube" ? "YouTube" : p === "whatsapp" ? "WhatsApp" : p[0].toUpperCase() + p.slice(1));

const TABS: Record<"brand" | "links" | "contact" | "bottom", Field[]> = {
  brand: [
    { kind: "segmented", key: "layout", label: "Layout", options: [{ value: "split", label: "Split" }, { value: "stacked", label: "Stacked" }, { value: "centered", label: "Centered" }] },
    { kind: "image", key: "logo", label: "Footer logo", aspect: "1/1" },
    { kind: "color", key: "background", label: "Background", allowEmpty: true },
    { kind: "color", key: "textColor", label: "Text colour", allowEmpty: true },
    { kind: "color", key: "accentColor", label: "Accent colour", allowEmpty: true },
    { kind: "textarea", key: "description", label: "Description", max: 200 },
    { kind: "text", key: "descriptionAccent", label: "Description accent (italic)", max: 120 },
    { kind: "toggle", key: "newsletter.enabled", label: "Show newsletter sign-up" },
    { kind: "text", key: "newsletter.heading", label: "Newsletter heading", max: 80 },
    { kind: "toggle", key: "marquee.enabled", label: "Show scrolling words above the footer" },
    { kind: "stringList", key: "marquee.words", label: "Scrolling words", itemLabel: "Word", max: 16 },
    { kind: "toggle", key: "bigWordmark", label: "Show the large wordmark" },
  ],
  links: [
    {
      kind: "list",
      key: "columns",
      label: "Link columns",
      itemLabel: "Column",
      titleKey: "title",
      max: 5,
      create: () => ({ id: newId("col"), title: "New column", links: [] }),
      fields: [
        { kind: "text", key: "title", label: "Column title", max: 40 },
        { kind: "list", key: "links", label: "Links", itemLabel: "Link", titleKey: "label", max: 12, create: createLink, fields: linkFields },
      ],
    },
    { kind: "list", key: "legalLinks", label: "Policy links (bottom row)", itemLabel: "Link", titleKey: "label", max: 8, create: createLink, fields: linkFields },
  ],
  contact: [
    { kind: "text", key: "contact.address", label: "Address", max: 120 },
    { kind: "text", key: "contact.email", label: "Email", max: 120 },
    { kind: "text", key: "contact.phone", label: "Phone", max: 40 },
    { kind: "text", key: "contact.note", label: "Note (hours, dispatch time…)", max: 120 },
    {
      kind: "list",
      key: "social",
      label: "Social links",
      itemLabel: "Social link",
      titleKey: "platform",
      max: 8,
      create: () => ({ id: newId("soc"), platform: "instagram", url: "https://www.instagram.com/" }),
      fields: [
        { kind: "select", key: "platform", label: "Platform", options: SOCIAL_PLATFORMS.map((p) => ({ value: p, label: platformName(p) })) },
        { kind: "url", key: "url", label: "Profile link" },
      ],
    },
  ],
  bottom: [
    { kind: "text", key: "copyright", label: "Copyright", max: 160 },
    { kind: "stringList", key: "paymentIcons", label: "Payment methods shown", itemLabel: "Payment method", max: 10 },
    { kind: "text", key: "paymentNote", label: "Payment note", max: 120 },
  ],
};

export function FooterEditor() {
  const [footer, setFooter] = useContentSlice("footer");
  const [tab, setTab] = useState<keyof typeof TABS>("brand");
  return (
    <EditorLayout path="/" scrollTo="site-footer">
      <PaneHeader title="Footer" description="Shown on every page." />
      <Tabs label="Footer settings" value={tab} onChange={setTab} options={[{ value: "brand", label: "Brand & layout" }, { value: "links", label: "Links" }, { value: "contact", label: "Contact & social" }, { value: "bottom", label: "Bottom row" }]} />
      <div className="flex-1 overflow-y-auto overscroll-contain p-4">
        <FieldList key={tab} fields={TABS[tab]} value={footer as unknown as Record<string, unknown>} onChange={(v) => setFooter(v as unknown as FooterSettings)} />
      </div>
    </EditorLayout>
  );
}

"use client";

import { useState } from "react";
import type { Field } from "@/cms/fields";
import { newId } from "@/cms/schema";
import { logoutAction } from "@/cms/actions";
import { AdminButton, AdminPageHeader, Panel } from "../admin-ui";
import { useContentSlice, useEditor } from "../cms/editor-store";
import { FieldList } from "../cms/fields";
import { FilterSelect, Notice } from "../cms/ui";
import { BoundFields, SettingsScreen } from "./settings-form";

const TESTIMONIALS: Field[] = [
  {
    kind: "list",
    key: "testimonials",
    label: "Quotes",
    itemLabel: "Testimonial",
    titleKey: "author",
    max: 100,
    help: "Only publish words a customer really wrote and agreed to share.",
    create: () => ({ id: newId("tst"), quote: "", author: "", location: "", product: "", visible: true }),
    fields: [
      { kind: "textarea", key: "quote", label: "Quote", max: 400 },
      { kind: "text", key: "author", label: "Customer name", max: 60 },
      { kind: "text", key: "location", label: "City", max: 60 },
      { kind: "text", key: "product", label: "Product", max: 80 },
      { kind: "toggle", key: "visible", label: "Show on the store" },
    ],
  },
];

const SOCIAL: Field[] = [
  {
    kind: "list",
    key: "social",
    label: "Photos",
    itemLabel: "Photo",
    titleKey: "alt",
    max: 60,
    create: () => ({ id: newId("soc"), image: "", alt: "", href: "https://www.instagram.com/vetrillai_clothing/", visible: true }),
    fields: [
      { kind: "image", key: "image", label: "Photo", aspect: "1/1" },
      { kind: "text", key: "alt", label: "Description", max: 160 },
      { kind: "url", key: "href", label: "Post link" },
      { kind: "toggle", key: "visible", label: "Show in the gallery" },
    ],
  },
];

const FAQ: Field[] = [
  {
    kind: "list",
    key: "faq",
    label: "Topics",
    itemLabel: "Topic",
    titleKey: "group",
    max: 20,
    create: () => ({ id: newId("faq"), group: "New topic", items: [] }),
    fields: [
      { kind: "text", key: "group", label: "Topic name", max: 80 },
      {
        kind: "list",
        key: "items",
        label: "Questions",
        itemLabel: "Question",
        titleKey: "q",
        max: 40,
        create: () => ({ id: newId("q"), q: "New question", a: "" }),
        fields: [
          { kind: "text", key: "q", label: "Question", max: 200 },
          { kind: "textarea", key: "a", label: "Answer", rows: 4, max: 2000 },
        ],
      },
    ],
  },
];

export const TestimonialsScreen = () => (
  <SettingsScreen title="Testimonials" description="Shown by the Testimonials section on any page.">
    <BoundFields path="library" fields={TESTIMONIALS} />
  </SettingsScreen>
);
export const SocialScreen = () => (
  <SettingsScreen title="Social gallery" description="Photos for the Instagram gallery section. Chosen by hand; nothing is pulled from Instagram.">
    <BoundFields path="library" fields={SOCIAL} />
  </SettingsScreen>
);
export const FaqScreen = () => (
  <SettingsScreen title="FAQ" description="Questions on the /faq page.">
    <BoundFields path="library" fields={FAQ} />
  </SettingsScreen>
);

const POLICY_FIELDS: Field[] = [
  { kind: "text", key: "title", label: "Page title", max: 80 },
  { kind: "text", key: "eyebrow", label: "Small label above the title", max: 60 },
  { kind: "text", key: "updated", label: "Last updated", max: 40 },
  { kind: "textarea", key: "description", label: "Search description", max: 170 },
  {
    kind: "list",
    key: "sections",
    label: "Sections",
    itemLabel: "Section",
    titleKey: "heading",
    max: 40,
    create: () => ({ id: newId("pol"), heading: "New section", body: "" }),
    fields: [
      { kind: "text", key: "heading", label: "Heading", max: 120 },
      { kind: "textarea", key: "body", label: "Text", rows: 8, max: 5000, help: "Leave a blank line between paragraphs." },
    ],
  },
];

export function PoliciesScreen() {
  const [library, setLibrary] = useContentSlice("library");
  const [key, setKey] = useState<string>("privacy-policy");
  const policy = library.policies.find((p) => p.key === key);
  return (
    <div className="max-w-3xl">
      <AdminPageHeader title="Policies" description="The legal pages linked in the footer. Have a professional check the wording." actions={<FilterSelect label="Policy" value={key} onChange={setKey} options={library.policies.map((p) => ({ value: p.key as string, label: p.title }))} />} />
      {policy && (
        <Panel>
          <FieldList key={key} fields={POLICY_FIELDS} value={policy as unknown as Record<string, unknown>} onChange={(v) => setLibrary({ ...library, policies: library.policies.map((p) => (p.key === key ? (v as unknown as typeof p) : p)) })} />
        </Panel>
      )}
    </div>
  );
}

/* ------------------------------ Settings ------------------------------ */

export const StoreSettings = () => (
  <SettingsScreen title="Store information" description="Used in the header, checkout, contact details and search results.">
    <BoundFields
      path="settings.store"
      fields={[
        { kind: "text", key: "name", label: "Store name", max: 80 },
        { kind: "text", key: "shortName", label: "Short name", max: 40 },
        { kind: "text", key: "tagline", label: "Tagline", max: 80 },
        { kind: "text", key: "email", label: "Email", max: 120 },
        { kind: "text", key: "phone", label: "Phone", max: 40 },
        { kind: "url", key: "whatsapp", label: "WhatsApp link", placeholder: "https://wa.me/91…" },
        { kind: "url", key: "instagram", label: "Instagram link" },
        { kind: "text", key: "instagramHandle", label: "Instagram handle", max: 60 },
        { kind: "text", key: "address", label: "Address", max: 160 },
        { kind: "text", key: "hours", label: "Opening hours", max: 80 },
      ]}
    />
  </SettingsScreen>
);

export const GeneralSettings = () => (
  <SettingsScreen title="General" description="Prices are in Indian rupees (₹) across the store.">
    <BoundFields title="Orders" path="settings.commerce" fields={[{ kind: "text", key: "dispatchText", label: "Dispatch message", help: "Shown on products and at checkout.", max: 80 }]} />
    <BoundFields
      title="Store effects"
      path="theme.layout"
      fields={[
        { kind: "toggle", key: "introAnimation", label: "Opening animation on the first visit" },
        { kind: "toggle", key: "customCursor", label: "Custom cursor on desktop" },
        { kind: "toggle", key: "grain", label: "Film grain texture" },
      ]}
    />
  </SettingsScreen>
);

export const SeoSettings = () => (
  <SettingsScreen title="SEO" description="Defaults for search engines and link previews. Each page, product and collection can have its own.">
    <BoundFields
      path="settings.seo"
      fields={[
        { kind: "text", key: "defaultTitle", label: "Homepage title", max: 80 },
        { kind: "text", key: "titleTemplate", label: "Title pattern for other pages", help: "%s is replaced by the page name.", max: 60 },
        { kind: "textarea", key: "description", label: "Description", max: 200 },
        { kind: "image", key: "ogImage", label: "Social sharing image", help: "1200 × 630 px works best.", aspect: "16/9" },
        { kind: "textarea", key: "keywords", label: "Keywords", max: 300 },
      ]}
    />
  </SettingsScreen>
);

export const ShippingSettings = () => (
  <SettingsScreen title="Shipping" description="Used in the bag and at checkout.">
    <BoundFields
      path="settings.commerce"
      fields={[
        { kind: "number", key: "shippingFee", label: "Standard shipping (₹)", min: 0 },
        { kind: "number", key: "freeShippingThreshold", label: "Free shipping from (₹)", min: 0, help: "0 makes shipping free for every order." },
        { kind: "number", key: "priorityFee", label: "Priority shipping (₹)", min: 0 },
      ]}
    />
  </SettingsScreen>
);

export const PaymentSettings = () => (
  <SettingsScreen title="Payments" description="What customers can choose at checkout.">
    <Notice tone="warning">
      <strong className="font-semibold">Online payments aren&apos;t live yet.</strong> Checkout still runs in demo mode. Taking real money needs a Razorpay account, a server that creates orders and checks payment signatures, and the secret key in the server&apos;s environment settings, never here.
    </Notice>
    <BoundFields
      title="Cash on delivery"
      path="settings.commerce"
      fields={[
        { kind: "toggle", key: "codEnabled", label: "Offer cash on delivery" },
        { kind: "number", key: "codFee", label: "Cash on delivery fee (₹)", min: 0 },
      ]}
    />
    <BoundFields
      title="Online methods shown"
      path="settings.payments"
      fields={[
        { kind: "toggle", key: "upi", label: "UPI" },
        { kind: "toggle", key: "cards", label: "Cards" },
        { kind: "toggle", key: "netbanking", label: "Net banking" },
        { kind: "toggle", key: "wallets", label: "Wallets" },
        { kind: "text", key: "razorpayKeyId", label: "Razorpay key ID (public)", help: "Starts with rzp_test_ or rzp_live_. Stored for the future integration; nothing uses it yet.", max: 60 },
      ]}
    />
  </SettingsScreen>
);

export function AccountScreen() {
  const session = useEditor((s) => s.session);
  const storage = useEditor((s) => s.snapshot.storage);
  return (
    <SettingsScreen title="Account">
      <Panel title="Signed in as">
        <dl className="space-y-3 text-sm">
          <div>
            <dt className="text-xs text-[#666]">Email</dt>
            <dd>{session.sub}</dd>
          </div>
          <div>
            <dt className="text-xs text-[#666]">Role</dt>
            <dd>{session.role === "owner" ? "Owner: can edit, publish and restore versions" : "Editor: can edit and save drafts. Only the owner publishes."}</dd>
          </div>
          <div>
            <dt className="text-xs text-[#666]">Content storage</dt>
            <dd>{storage.description}</dd>
          </div>
        </dl>
        <form action={logoutAction} className="mt-5">
          <AdminButton type="submit" variant="outline">
            Sign out
          </AdminButton>
        </form>
      </Panel>
      <Panel title="Change the password or add an editor">
        <p className="text-sm leading-relaxed text-[#444]">
          Sign-in details live in the server&apos;s environment settings, so they can&apos;t be changed on this screen. Set ADMIN_EMAIL and ADMIN_PASSWORD for the owner, or EDITOR_EMAIL and EDITOR_PASSWORD for an editor, then restart the site. Changing ADMIN_SESSION_SECRET signs everyone out.
        </p>
      </Panel>
    </SettingsScreen>
  );
}

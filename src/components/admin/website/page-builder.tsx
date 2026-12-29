"use client";

import { ArrowLeft, CalendarClock, Copy, Eye, EyeOff, PanelBottom, PanelTop, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useState } from "react";
import type { Field } from "@/cms/fields";
import { SECTION_META, newId, styleFieldsFor, type CmsPage, type Section } from "@/cms/schema";
import { inWindow } from "@/cms/storefront-view";
import { cn } from "@/lib/utils";
import { AdminLink } from "../access";
import { AdminButton } from "../admin-ui";
import { pagePath } from "../admin-shell";
import { useEditor } from "../cms/editor-store";
import { FieldList, withNewIds } from "../cms/fields";
import { ConfirmDialog, EmptyState, IconBtn, SortableList } from "../cms/ui";
import { EditorLayout, PaneHeader, Tabs } from "./editor-layout";
import { SectionIcon, SectionLibrary } from "./section-library";

const VISIBILITY_FIELDS: Field[] = [
  { kind: "text", key: "name", label: "Name in this editor", help: "Only admins see it.", max: 60 },
  { kind: "toggle", key: "visible", label: "Show this section" },
  { kind: "toggle", key: "hideOnMobile", label: "Hide on phones and tablets" },
  { kind: "toggle", key: "hideOnDesktop", label: "Hide on desktop" },
  { kind: "datetime", key: "startsAt", label: "Show from (optional)", help: "Your local time. Leave empty to show straight away." },
  { kind: "datetime", key: "endsAt", label: "Hide after (optional)" },
];

const SEO_FIELDS: Field[] = [
  { kind: "text", key: "seo.title", label: "Search title", max: 70, help: "Up to 70 characters. Empty uses the page title." },
  { kind: "textarea", key: "seo.description", label: "Search description", max: 170 },
  { kind: "image", key: "seo.ogImage", label: "Social sharing image", aspect: "16/9" },
  { kind: "url", key: "seo.canonical", label: "Canonical address (advanced)", placeholder: "Leave empty unless this copies another page" },
];

const label = (s: Section) => s.name || SECTION_META[s.type].label;
const summary = (s: Section) => {
  const heading = (s.settings as { heading?: string }).heading;
  return heading || SECTION_META[s.type].description;
};

function ChromeRow({ href, icon: Icon, title, text }: { href: string; icon: typeof PanelTop; title: string; text: string }) {
  return (
    <AdminLink href={href} className="flex min-h-12 items-center gap-3 rounded-lg bg-[#F7F7F7] px-3 py-2 hover:bg-[#F2F2F2]">
      <Icon className="size-4 text-[#666]" />
      <span className="text-sm">
        <span className="block font-medium">{title}</span>
        <span className="block text-xs text-[#666]">{text}</span>
      </span>
    </AdminLink>
  );
}

type SectionTab = "content" | "style" | "visibility";

function SectionEditor({ section, onChange, onBack }: { section: Section; onChange: (s: Section) => void; onBack: () => void }) {
  const [tab, setTab] = useState<SectionTab>("content");
  const meta = SECTION_META[section.type];
  return (
    <>
      <div className="flex items-center gap-2 border-b border-[#EAEAEA] px-2 py-2">
        <IconBtn label="Back to sections" onClick={onBack}>
          <ArrowLeft />
        </IconBtn>
        <SectionIcon type={section.type} />
        <h1 className="truncate text-sm font-semibold">{label(section)}</h1>
      </div>
      <Tabs label="Section settings" value={tab} onChange={setTab} options={[{ value: "content", label: "Content" }, { value: "style", label: "Style" }, { value: "visibility", label: "Visibility" }]} />
      <div className="flex-1 overflow-y-auto overscroll-contain p-4">
        {tab === "content" && <FieldList fields={meta.fields} value={section.settings as unknown as Record<string, unknown>} onChange={(settings) => onChange({ ...section, settings } as unknown as Section)} />}
        {tab === "style" && <FieldList fields={styleFieldsFor(section.type)} value={section.style as unknown as Record<string, unknown>} onChange={(style) => onChange({ ...section, style } as unknown as Section)} />}
        {tab === "visibility" && <FieldList fields={VISIBILITY_FIELDS} value={section as unknown as Record<string, unknown>} onChange={(v) => onChange(v as unknown as Section)} />}
      </div>
    </>
  );
}

export function PageBuilder({ pageId }: { pageId: string }) {
  const page = useEditor((s) => s.content.pages.find((p) => p.id === pageId));
  const update = useEditor((s) => s.update);
  const linked = useSearchParams().get("section");
  const [selected, setSelected] = useState<string | null>(linked);
  const [now] = useState(() => Date.now());
  const [view, setView] = useState<"edit" | "preview">("edit");
  const [tab, setTab] = useState<"sections" | "page">("sections");
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<Section | null>(null);

  const setPage = useCallback((recipe: (p: CmsPage) => CmsPage) => update((c) => ({ ...c, pages: c.pages.map((p) => (p.id === pageId ? recipe(p) : p)) })), [update, pageId]);
  const setSections = (recipe: (s: Section[]) => Section[]) => setPage((p) => ({ ...p, sections: recipe(p.sections) }));
  const selectFromPreview = useCallback((id: string) => {
    setSelected(id);
    setTab("sections");
    setView("edit");
  }, []);

  if (!page)
    return (
      <>
        <h1 className="sr-only">Edit page</h1>
        <EmptyState title="This page doesn't exist" action={<Link href="/admin/website/pages" className="inline-flex items-center text-sm underline">Back to pages</Link>}>
          It may have been deleted. Pages you can edit are listed under Pages.
        </EmptyState>
      </>
    );

  const section = page.sections.find((s) => s.id === selected);
  const pageFields: Field[] = [
    { kind: "text", key: "title", label: "Page title", max: 80 },
    ...(page.kind === "home" || page.kind === "about" || page.kind === "contact"
      ? []
      : ([
          { kind: "text", key: "slug", label: "Address", help: `vetrillai.in/p/${page.slug}. Lowercase letters, numbers and dashes.`, max: 80 },
          { kind: "toggle", key: "visible", label: "Visible to visitors", help: "Hidden pages show “not found”." },
        ] as Field[])),
    { kind: "group", label: "Search & social", fields: SEO_FIELDS },
  ];

  return (
    <EditorLayout path={pagePath(page)} scrollTo={selected} onSelect={selectFromPreview} view={view} onViewChange={setView}>
      {section ? (
        <SectionEditor key={section.id} section={section} onBack={() => setSelected(null)} onChange={(s) => setSections((list) => list.map((x) => (x.id === s.id ? s : x)))} />
      ) : (
        <>
          <PaneHeader
            title={page.kind === "home" ? "Homepage" : page.title}
            description={page.kind === "home" ? "Drag to reorder, or click a section in the preview." : <AdminLink href="/admin/website/pages" className="underline">All pages</AdminLink>}
            actions={
              <AdminButton className="h-9 shrink-0 px-3" onClick={() => setAdding(true)}>
                <Plus /> Add
              </AdminButton>
            }
          />
          <Tabs label="Page editor" value={tab} onChange={setTab} options={[{ value: "sections", label: `Sections (${page.sections.length})` }, { value: "page", label: "Page & SEO" }]} />
          <div className="flex-1 overflow-y-auto overscroll-contain p-3">
            {tab === "page" ? (
              <div className="p-1">
                <FieldList fields={pageFields} value={page as unknown as Record<string, unknown>} onChange={(v) => setPage(() => v as unknown as CmsPage)} />
              </div>
            ) : (
              <div className="space-y-2">
                <ChromeRow href="/admin/website/header" icon={PanelTop} title="Announcement bar, header & navigation" text="Same on every page" />
                {page.sections.length === 0 && (
                  <EmptyState title="No sections yet" action={<AdminButton onClick={() => setAdding(true)}><Plus /> Add a section</AdminButton>}>
                    Build this page from ready-made blocks.
                  </EmptyState>
                )}
                <SortableList items={page.sections} getId={(s) => s.id} getLabel={label} onChange={(next) => setSections(() => next)}>
                  {(s, handle, i) => (
                    <div className={cn("flex items-center gap-1 rounded-lg border border-[#EAEAEA] bg-white py-1 pr-1 pl-0.5", !s.visible && "bg-[#FAFAFA]")}>
                      {handle}
                      <button type="button" onClick={() => setSelected(s.id)} className={cn("flex min-h-11 min-w-0 flex-1 items-center gap-2.5 text-left", !s.visible && "opacity-50")}>
                        <SectionIcon type={s.type} className="text-[#666]" />
                        <span className="min-w-0">
                          <span className="flex items-center gap-1.5 text-sm font-medium">
                            <span className="line-clamp-2">{label(s)}</span>
                            {(s.startsAt || s.endsAt) && <CalendarClock className="size-3.5 shrink-0 text-[#666]" aria-label={inWindow(s, now) ? "Scheduled, showing now" : "Scheduled, not showing now"} />}
                          </span>
                          <span className="block truncate text-xs text-[#666]">{summary(s)}</span>
                        </span>
                      </button>
                      <IconBtn className="size-8" label={s.visible ? `Hide ${label(s)}` : `Show ${label(s)}`} onClick={() => setSections((list) => list.map((x) => (x.id === s.id ? { ...x, visible: !x.visible } : x)))}>
                        {s.visible ? <Eye /> : <EyeOff />}
                      </IconBtn>
                      <IconBtn
                        className="size-8"
                        label={`Duplicate ${label(s)}`}
                        onClick={() => {
                          const copy = { ...withNewIds(s), id: newId("sec"), name: `${label(s)} copy`.slice(0, 60) } as Section;
                          setSections((list) => [...list.slice(0, i + 1), copy, ...list.slice(i + 1)]);
                        }}
                      >
                        <Copy />
                      </IconBtn>
                      <IconBtn className="size-8" danger label={`Delete ${label(s)}`} onClick={() => setRemoving(s)}>
                        <Trash2 />
                      </IconBtn>
                    </div>
                  )}
                </SortableList>
                <ChromeRow href="/admin/website/footer" icon={PanelBottom} title="Footer" text="Same on every page" />
              </div>
            )}
          </div>
        </>
      )}
      <SectionLibrary
        open={adding}
        onClose={() => setAdding(false)}
        onAdd={(s) => {
          setSections((list) => [...list, s]);
          setSelected(s.id);
        }}
      />
      <ConfirmDialog
        open={removing !== null}
        onClose={() => setRemoving(null)}
        onConfirm={() => {
          setSections((list) => list.filter((x) => x.id !== removing?.id));
          setRemoving(null);
        }}
        title={removing ? `Delete “${label(removing)}”?` : ""}
        confirmLabel="Delete section"
        danger
      >
        It disappears from the draft now and from the live page when you publish. To take it off the page for a while, hide it instead.
      </ConfirmDialog>
    </EditorLayout>
  );
}

export function HomepageBuilder() {
  const id = useEditor((s) => s.content.pages.find((p) => p.kind === "home")?.id);
  return id ? <PageBuilder pageId={id} /> : <EmptyState title="The homepage is missing from the draft">Restore an earlier version from Version history.</EmptyState>;
}

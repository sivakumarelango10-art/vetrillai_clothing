"use client";

import { Copy, Eye, EyeOff, Pencil, Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Dialog, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { RESERVED_SLUGS, createSection, newId, type CmsPage, type Section } from "@/cms/schema";
import { AdminLink } from "../access";
import { AdminButton, AdminPageHeader, Panel } from "../admin-ui";
import { pagePath } from "../admin-shell";
import { useEditor } from "../cms/editor-store";
import { ainput, alabel, withNewIds } from "../cms/fields";
import { AdminDialogContent, ConfirmDialog, EmptyState, IconBtn, Pill, SearchInput, TableWrap, Th, uniqueSlug, useTable } from "../cms/ui";

const KINDS: Record<CmsPage["kind"], string> = { home: "Homepage", about: "About", contact: "Contact", standard: "Custom page", campaign: "Campaign landing page", collection: "Collection landing page" };
const CREATABLE = ["standard", "campaign", "collection"] as const;

function starter(kind: (typeof CREATABLE)[number], title: string, collection: string): Section[] {
  const s = (x: unknown) => x as Section;
  if (kind === "campaign")
    return [
      s(createSection("promoBanner", { eyebrow: "Campaign", heading: title, heightDesktop: "75", heightMobile: "75", primaryCta: { label: "Shop now", href: "/shop" } })),
      s(createSection("products", { source: "sale", heading: "In this offer", layout: "grid" })),
      s(createSection("countdown", { heading: "Ends soon", endsAt: new Date(Date.now() + 7 * 86400000).toISOString() })),
    ];
  if (kind === "collection")
    return [
      s(createSection("pageHeader", { eyebrow: "Collection", heading: title })),
      s(createSection("products", { source: collection ? "collection" : "new", collection, layout: "grid", limit: 24, heading: "" })),
    ];
  return [s(createSection("pageHeader", { heading: title })), s(createSection("richText", { body: "Add your text here." }))];
}

export function PagesList() {
  const pages = useEditor((s) => s.content.pages);
  const collections = useEditor((s) => s.content.catalog.collections);
  const update = useEditor((s) => s.update);
  const save = useEditor((s) => s.save);
  const router = useRouter();
  const [q, setQ] = useState("");
  const [creating, setCreating] = useState(false);
  const [title, setTitle] = useState("");
  const [kind, setKind] = useState<(typeof CREATABLE)[number]>("standard");
  const [collection, setCollection] = useState("");
  const [removing, setRemoving] = useState<CmsPage | null>(null);
  const list = pages.filter((p) => `${p.title} ${p.slug}`.toLowerCase().includes(q.trim().toLowerCase()));
  const table = useTable(list, { title: (p) => p.title, kind: (p) => KINDS[p.kind], sections: (p) => p.sections.length }, { key: "title" });
  const taken = () => [...pages.map((p) => p.slug), ...RESERVED_SLUGS];

  /** New pages are saved at once so their address works in the preview. */
  const add = async (page: CmsPage) => {
    update((c) => ({ ...c, pages: [...c.pages, page] }));
    await save();
    router.push(`/admin/website/pages/${page.id}`);
  };
  const create = () => {
    const name = title.trim();
    if (!name) return;
    void add({ id: newId("page"), slug: uniqueSlug(name, taken()), title: name, kind, visible: true, seo: { title: "", description: "", ogImage: "", canonical: "" }, sections: starter(kind, name, collection) });
  };

  return (
    <>
      <AdminPageHeader
        title="Page builder"
        description="Edit the About and Contact pages, or build campaign, collection and custom pages."
        actions={
          <AdminButton onClick={() => setCreating(true)}>
            <Plus /> New page
          </AdminButton>
        }
      />
      <Panel>
        <SearchInput value={q} onChange={setQ} placeholder="Search pages" />
        <div className="mt-4">
          {list.length === 0 ? (
            <EmptyState title="No page matches your search" />
          ) : (
            <TableWrap>
              <thead>
                <tr>
                  <Th table={table} sort="title">Page</Th>
                  <Th table={table} sort="kind">Type</Th>
                  <Th table={table} sort="sections">Sections</Th>
                  <Th>Status</Th>
                  <Th />
                </tr>
              </thead>
              <tbody>
                {table.rows.map((p) => {
                  const fixed = p.kind === "home" || p.kind === "about" || p.kind === "contact";
                  const href = p.kind === "home" ? "/admin/website/homepage" : `/admin/website/pages/${p.id}`;
                  return (
                    <tr key={p.id}>
                      <td>
                        <AdminLink href={href} className="inline-flex items-center font-medium hover:underline" otherwise={<span className="font-medium">{p.title}</span>}>
                          {p.title}
                        </AdminLink>
                        <span className="block text-xs text-[#666]">{pagePath(p)}</span>
                      </td>
                      <td>{KINDS[p.kind]}</td>
                      <td data-label="Sections" className="tabular-nums">{p.sections.length}</td>
                      <td>{p.visible ? <Pill tone="solid">Visible</Pill> : <Pill>Hidden</Pill>}</td>
                      <td>
                        <div className="flex justify-end">
                          <AdminLink href={href} aria-label={`Edit ${p.title}`} className="inline-flex size-9 items-center justify-center rounded-md text-[#666] hover:bg-[#F2F2F2] hover:text-[#111]">
                            <Pencil className="size-4" />
                          </AdminLink>
                          {!fixed && (
                            <IconBtn label={p.visible ? `Hide ${p.title}` : `Show ${p.title}`} onClick={() => update((c) => ({ ...c, pages: c.pages.map((x) => (x.id === p.id ? { ...x, visible: !x.visible } : x)) }))}>
                              {p.visible ? <Eye /> : <EyeOff />}
                            </IconBtn>
                          )}
                          <IconBtn
                            label={`Duplicate ${p.title}`}
                            onClick={() => {
                              const name = `${p.title} copy`.slice(0, 80);
                              void add({ ...withNewIds(p), id: newId("page"), kind: fixed ? "standard" : p.kind, title: name, slug: uniqueSlug(name, taken()), visible: false, seo: { ...p.seo, canonical: "" } });
                            }}
                          >
                            <Copy />
                          </IconBtn>
                          {!fixed && (
                            <IconBtn danger label={`Delete ${p.title}`} onClick={() => setRemoving(p)}>
                              <Trash2 />
                            </IconBtn>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </TableWrap>
          )}
        </div>
      </Panel>

      <Dialog open={creating} onOpenChange={setCreating}>
        <AdminDialogContent>
          <DialogHeader>
            <DialogTitle className="text-lg font-semibold">New page</DialogTitle>
            <DialogDescription className="text-sm text-[#666]">It starts with a few sections you can change. Visitors see it after you publish.</DialogDescription>
          </DialogHeader>
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              create();
            }}
          >
            <label className="block">
              <span className={alabel}>Page title</span>
              <input autoFocus required maxLength={80} value={title} onChange={(e) => setTitle(e.target.value)} className={ainput} placeholder="Pongal Edit" />
            </label>
            <label className="block">
              <span className={alabel}>Type</span>
              <select value={kind} onChange={(e) => setKind(e.target.value as typeof kind)} className={ainput}>
                {CREATABLE.map((k) => (
                  <option key={k} value={k}>
                    {KINDS[k]}
                  </option>
                ))}
              </select>
            </label>
            {kind === "collection" && (
              <label className="block">
                <span className={alabel}>Collection</span>
                <select value={collection} onChange={(e) => setCollection(e.target.value)} className={ainput}>
                  <option value="">Choose later</option>
                  {collections.map((c) => (
                    <option key={c.slug} value={c.slug}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <div className="flex justify-end gap-2">
              <AdminButton type="button" variant="outline" onClick={() => setCreating(false)}>
                Cancel
              </AdminButton>
              <AdminButton type="submit" disabled={!title.trim()}>
                Create page
              </AdminButton>
            </div>
          </form>
        </AdminDialogContent>
      </Dialog>
      <ConfirmDialog
        open={removing !== null}
        onClose={() => setRemoving(null)}
        onConfirm={() => {
          update((c) => ({ ...c, pages: c.pages.filter((p) => p.id !== removing?.id) }));
          setRemoving(null);
        }}
        title={`Delete “${removing?.title}”?`}
        confirmLabel="Delete page"
        danger
      >
        The page and its sections are removed from the draft. Links to {removing && pagePath(removing)} stop working when you publish.
      </ConfirmDialog>
    </>
  );
}

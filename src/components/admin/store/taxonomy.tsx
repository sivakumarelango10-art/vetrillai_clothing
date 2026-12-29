"use client";

import { ArrowLeft, Eye, EyeOff, Pencil, Plus, Trash2 } from "lucide-react";
import Image from "next/image";
import { useState } from "react";
import type { Field } from "@/cms/fields";
import { categorySchema, collectionSchema, type Catalog } from "@/cms/schema";
import { Dialog, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AdminButton, AdminPageHeader, Panel } from "../admin-ui";
import { useEditor } from "../cms/editor-store";
import { FieldList, ProductPicker, ainput, alabel } from "../cms/fields";
import { AdminDialogContent, ConfirmDialog, EmptyState, IconBtn, Pill, SortableList, slugify, uniqueSlug } from "../cms/ui";

type Category = Catalog["categories"][number];
type Collection = Catalog["collections"][number];

const CATEGORY_FIELDS: Field[] = [
  { kind: "text", key: "name", label: "Name", max: 60 },
  { kind: "text", key: "tagline", label: "Tagline", max: 160 },
  { kind: "image", key: "image", label: "Image", aspect: "3/4" },
  { kind: "toggle", key: "visible", label: "Show on the store" },
];

const COLLECTION_FIELDS: Field[] = [
  { kind: "text", key: "name", label: "Name", max: 80 },
  { kind: "textarea", key: "description", label: "Description", max: 400 },
  { kind: "toggle", key: "visible", label: "Show on the store" },
  { kind: "image", key: "image", label: "Card image", help: "Used in collection lists and the menu.", aspect: "3/4" },
  { kind: "image", key: "banner", label: "Page banner · desktop", aspect: "16/9" },
  { kind: "image", key: "portrait", label: "Page banner · mobile", aspect: "3/4" },
  { kind: "segmented", key: "layout", label: "Product grid", options: [{ value: "auto", label: "Same as shop" }, { value: "grid3", label: "3 columns" }, { value: "grid4", label: "4 columns" }] },
  {
    kind: "group",
    label: "Search & social",
    collapsed: true,
    fields: [
      { kind: "text", key: "seo.title", label: "Search title", max: 70 },
      { kind: "textarea", key: "seo.description", label: "Search description", max: 170 },
      { kind: "image", key: "seo.ogImage", label: "Social sharing image", aspect: "16/9" },
      { kind: "url", key: "seo.canonical", label: "Canonical address (advanced)" },
    ],
  },
];

function Row({ item, count, handle, onEdit, onToggle, onDelete }: { item: { name: string; slug: string; image: string; visible: boolean }; count: number; handle: React.ReactNode; onEdit: () => void; onToggle: () => void; onDelete: () => void }) {
  return (
    <div className="flex items-center gap-2 rounded-lg border border-[#EAEAEA] bg-white p-1.5 max-sm:gap-1">
      {handle}
      <span className="relative h-14 w-11 shrink-0 overflow-hidden rounded bg-[#F2F2F2]">{item.image && <Image src={item.image} alt="" fill sizes="44px" className="object-cover" />}</span>
      <button type="button" onClick={onEdit} className="min-w-0 flex-1 text-left">
        <span className="block text-sm font-medium break-words">{item.name}</span>
        <span className="block text-xs text-[#666]">
          {count} product{count === 1 ? "" : "s"}
        </span>
      </button>
      {!item.visible && <Pill>Hidden</Pill>}
      {/* On the narrowest phones the name itself opens the editor. */}
      <IconBtn className="max-[419px]:hidden" label={`Edit ${item.name}`} onClick={onEdit}>
        <Pencil />
      </IconBtn>
      <IconBtn label={item.visible ? `Hide ${item.name}` : `Show ${item.name}`} onClick={onToggle}>
        {item.visible ? <Eye /> : <EyeOff />}
      </IconBtn>
      <IconBtn danger label={`Delete ${item.name}`} onClick={onDelete}>
        <Trash2 />
      </IconBtn>
    </div>
  );
}

/** Asks for the name first, because the web address is made from it and then stays the same. */
export function CreateDialog({ kind, max, taken, onClose, onCreate }: { kind: "category" | "collection"; max: number; taken: string[]; onClose: () => void; onCreate: (slug: string, name: string) => void }) {
  const [name, setName] = useState("");
  const slug = uniqueSlug(slugify(name) || kind, taken);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <AdminDialogContent>
        <DialogHeader>
          <DialogTitle className="text-lg font-semibold">Add a {kind}</DialogTitle>
          <DialogDescription className="text-sm text-[#666]">You can rename it later. The address stays the same so shared links keep working.</DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (name.trim()) onCreate(slug, name.trim());
          }}
        >
          <label className="block">
            <span className={alabel}>Name</span>
            <input autoFocus required maxLength={max} value={name} onChange={(e) => setName(e.target.value)} className={ainput} />
          </label>
          <p className="mt-1.5 text-xs text-[#666]">Address: {kind === "collection" ? `/collections/${slug}` : `/shop?category=${slug}`}</p>
          <div className="mt-5 flex justify-end gap-2">
            <AdminButton type="button" variant="outline" onClick={onClose}>
              Cancel
            </AdminButton>
            <AdminButton type="submit" disabled={!name.trim()}>
              Add {kind}
            </AdminButton>
          </div>
        </form>
      </AdminDialogContent>
    </Dialog>
  );
}

function EditHeader({ title, onBack }: { title: string; onBack: () => void }) {
  return (
    <div className="mb-6 flex items-center gap-2">
      <IconBtn label="Back" onClick={onBack}>
        <ArrowLeft />
      </IconBtn>
      <h1 className="text-2xl font-semibold tracking-[-0.02em]">{title}</h1>
    </div>
  );
}

export function CategoriesScreen() {
  const catalog = useEditor((s) => s.content.catalog);
  const update = useEditor((s) => s.update);
  const [editing, setEditing] = useState<string | null>(null);
  const [removing, setRemoving] = useState<Category | null>(null);
  const [creating, setCreating] = useState(false);
  const set = (categories: Category[]) => update((c) => ({ ...c, catalog: { ...c.catalog, categories } }));
  const list = catalog.categories;
  const count = (slug: string) => catalog.products.filter((p) => p.category === slug).length;
  const current = list.find((c) => c.slug === editing);
  if (current)
    return (
      <div className="max-w-2xl">
        <EditHeader title={current.name || "Category"} onBack={() => setEditing(null)} />
        <Panel>
          <FieldList fields={CATEGORY_FIELDS} value={current as unknown as Record<string, unknown>} onChange={(v) => set(list.map((c) => (c.slug === editing ? (v as unknown as Category) : c)))} />
        </Panel>
      </div>
    );
  return (
    <div className="max-w-3xl">
      <AdminPageHeader
        title="Categories"
        description="Product types shown in the menu, shop filters and category sections. Drag to reorder."
        actions={
          <AdminButton
            onClick={() => setCreating(true)}
          >
            <Plus /> Add category
          </AdminButton>
        }
      />
      <Panel>
        {list.length === 0 && <EmptyState title="No categories yet" />}
        <SortableList items={list} getId={(c) => c.slug} getLabel={(c) => c.name} onChange={set}>
          {(c, handle) => <Row item={c} count={count(c.slug)} handle={handle} onEdit={() => setEditing(c.slug)} onToggle={() => set(list.map((x) => (x.slug === c.slug ? { ...x, visible: !x.visible } : x)))} onDelete={() => setRemoving(c)} />}
        </SortableList>
      </Panel>
      {creating && (
        <CreateDialog
          kind="category"
          max={60}
          taken={list.map((c) => c.slug)}
          onClose={() => setCreating(false)}
          onCreate={(slug, name) => {
            set([...list, categorySchema.parse({ slug, name })]);
            setCreating(false);
            setEditing(slug);
          }}
        />
      )}
      {removing && count(removing.slug) > 0 ? (
        <ConfirmDialog open onClose={() => setRemoving(null)} onConfirm={() => setRemoving(null)} title={`“${removing.name}” still has products`} confirmLabel="OK">
          Move its {count(removing.slug)} products to another category first, or hide the category.
        </ConfirmDialog>
      ) : (
        <ConfirmDialog
          open={removing !== null}
          onClose={() => setRemoving(null)}
          onConfirm={() => {
            set(list.filter((c) => c.slug !== removing?.slug));
            setRemoving(null);
          }}
          title={`Delete “${removing?.name}”?`}
          confirmLabel="Delete category"
          danger
        >
          It has no products. Menu links to it stop filtering.
        </ConfirmDialog>
      )}
    </div>
  );
}

export function CollectionsScreen() {
  const catalog = useEditor((s) => s.content.catalog);
  const update = useEditor((s) => s.update);
  const [editing, setEditing] = useState<string | null>(null);
  const [removing, setRemoving] = useState<Collection | null>(null);
  const [creating, setCreating] = useState(false);
  const list = catalog.collections;
  const set = (collections: Collection[]) => update((c) => ({ ...c, catalog: { ...c.catalog, collections } }));
  const current = list.find((c) => c.slug === editing);
  if (current) {
    const patch = (v: Collection) => set(list.map((c) => (c.slug === editing ? v : c)));
    return (
      <>
        <EditHeader title={current.name || "Collection"} onBack={() => setEditing(null)} />
        <div className="grid items-start gap-6 xl:grid-cols-2">
          <Panel title="Details">
            <FieldList fields={COLLECTION_FIELDS} value={current as unknown as Record<string, unknown>} onChange={(v) => patch(v as unknown as Collection)} />
          </Panel>
          <Panel title={`Products (${current.productIds.length})`}>
            <p className="-mt-3 mb-4 text-xs text-[#666]">Drag to set the order customers see.</p>
            <ProductPicker value={current.productIds} onChange={(productIds) => patch({ ...current, productIds })} />
          </Panel>
        </div>
      </>
    );
  }
  return (
    <div className="max-w-3xl">
      <AdminPageHeader
        title="Collections"
        description="Curated edits with their own page. Drag to reorder."
        actions={
          <AdminButton
            onClick={() => setCreating(true)}
          >
            <Plus /> Add collection
          </AdminButton>
        }
      />
      <Panel>
        {list.length === 0 && <EmptyState title="No collections yet" />}
        <SortableList items={list} getId={(c) => c.slug} getLabel={(c) => c.name} onChange={set}>
          {(c, handle) => <Row item={c} count={c.productIds.length} handle={handle} onEdit={() => setEditing(c.slug)} onToggle={() => set(list.map((x) => (x.slug === c.slug ? { ...x, visible: !x.visible } : x)))} onDelete={() => setRemoving(c)} />}
        </SortableList>
      </Panel>
      {creating && (
        <CreateDialog
          kind="collection"
          max={80}
          taken={list.map((c) => c.slug)}
          onClose={() => setCreating(false)}
          onCreate={(slug, name) => {
            set([...list, collectionSchema.parse({ slug, name, visible: false })]);
            setCreating(false);
            setEditing(slug);
          }}
        />
      )}
      <ConfirmDialog
        open={removing !== null}
        onClose={() => setRemoving(null)}
        onConfirm={() => {
          set(list.filter((c) => c.slug !== removing?.slug));
          setRemoving(null);
        }}
        title={`Delete “${removing?.name}”?`}
        confirmLabel="Delete collection"
        danger
      >
        Its products stay in the store. The page /collections/{removing?.slug} stops working when you publish.
      </ConfirmDialog>
    </div>
  );
}

"use client";

import { ExternalLink, Eye, EyeOff, LogOut, Menu, Rocket, Search, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { signOutAction } from "@/server/actions/auth";
import { DEVELOPER_SCREEN, sectionOf, type AdminSection } from "@/lib/admin-sections";
import { SectionOff, useAccess } from "./access";
import { AdminButton } from "./admin-ui";
import { useEditor } from "./cms/editor-store";
import { AdminDialogContent, ConfirmDialog, formatDateTime } from "./cms/ui";
import { NAV } from "./nav";
import { AdminLive } from "./store/live";
import { Dialog, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

/** The menu as this person sees it: hidden screens and empty groups are left out. */
function useNav() {
  const { can, developer } = useAccess();
  const groups = NAV.map((g) => ({ ...g, items: g.items.filter((i) => can(i.href)) })).filter((g) => g.items.length);
  return developer ? [...groups, { title: "Developer", items: [{ href: DEVELOPER_SCREEN, label: "Section visibility", icon: EyeOff, words: "hide show unhide admin developer" }] }] : groups;
}

function SideNav({ onNavigate }: { onNavigate?: () => void }) {
  const { developer, hidden } = useAccess();
  const nav = useNav();
  const off = (href: string) => {
    const section = developer ? sectionOf(href) : null;
    return section !== null && hidden.has(section);
  };
  const pathname = usePathname();
  const active = (href: string) => (href === "/admin" ? pathname === href : pathname === href || pathname.startsWith(`${href}/`));
  return (
    <nav aria-label="Admin" className="flex-1 overflow-y-auto overscroll-contain px-3 pb-6">
      {nav.map((g) => (
        <div key={g.title} className="mt-5 first:mt-1">
          {g.title && <p className="px-3 pb-1.5 text-[11px] font-semibold text-[#767676]">{g.title}</p>}
          <ul className="space-y-0.5">
            {g.items.map(({ href, label, icon: Icon }) => (
              <li key={href}>
                <Link href={href} onClick={onNavigate} aria-current={active(href) ? "page" : undefined} className={cn("flex min-h-9 items-center gap-2.5 rounded-lg px-3 text-[13px] font-medium transition-colors", active(href) ? "bg-[#111] text-white" : "text-[#444] hover:bg-[#F2F2F2] hover:text-[#111]")}>
                  <Icon className="size-4 shrink-0 stroke-[1.75]" /> {label}
                  {off(href) && <EyeOff className="ml-auto size-3.5 shrink-0 opacity-60" role="img" aria-label="Hidden from administrators" />}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}

function Brand() {
  return (
    <Link href="/admin" className="flex h-16 shrink-0 items-center gap-2.5 px-6">
      <Image src="/assets/logo/vetrillai-leaf-square.png" alt="" width={28} height={28} className="rounded-md grayscale" />
      <span className="text-sm font-semibold">
        Vetrillai <span className="font-normal text-[#666]">Admin</span>
      </span>
    </Link>
  );
}

function SideFooter() {
  const session = useEditor((s) => s.session);
  return (
    <div className="border-t border-[#EAEAEA] p-3">
      <a href="/api/preview?exit=1&path=/" target="_blank" rel="noreferrer" className="flex min-h-9 items-center gap-2.5 rounded-lg px-3 text-[13px] font-medium text-[#444] hover:bg-[#F2F2F2]">
        <ExternalLink className="size-4" /> View live store
      </a>
      <div className="mt-1 flex items-center gap-2 px-3 py-1">
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-medium">{session.name || session.email}</p>
          <p className="truncate text-[11px] text-[#666]">{session.name ? session.email : session.developer ? "Developer" : "Administrator"}</p>
        </div>
        <form action={signOutAction}>
          <button type="submit" className="inline-flex size-9 items-center justify-center rounded-md text-[#666] hover:bg-[#F2F2F2] hover:text-[#111]" aria-label="Sign out" title="Sign out">
            <LogOut className="size-4" />
          </button>
        </form>
      </div>
    </div>
  );
}

/** Jump to any admin screen or product. */
function QuickSearch() {
  const router = useRouter();
  const nav = useNav();
  const products = useEditor((s) => s.content.catalog.products);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [cursor, setCursor] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const term = q.trim().toLowerCase();
  const results = !term
    ? []
    : [
        ...nav.flatMap((g) => g.items).filter((i) => `${i.label} ${i.words ?? ""}`.toLowerCase().includes(term)).map((i) => ({ href: i.href, label: i.label, hint: "Screen" })),
        ...products.filter((p) => `${p.name} ${p.sku}`.toLowerCase().includes(term)).map((p) => ({ href: `/admin/products/${p.id}`, label: p.name, hint: "Product" })),
      ].slice(0, 8);
  const go = (href: string) => {
    setQ("");
    setOpen(false);
    router.push(href);
  };
  return (
    <div ref={box} className="relative hidden w-full max-w-sm md:block" onBlur={(e) => !box.current?.contains(e.relatedTarget) && setOpen(false)}>
      <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#888]" />
      <input
        role="combobox"
        aria-expanded={open && results.length > 0}
        aria-controls="admin-search-results"
        aria-label="Search screens and products"
        placeholder="Search screens and products"
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setCursor(0);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={(e) => {
          if (e.key === "Escape") setOpen(false);
          if (e.key === "ArrowDown") setCursor((c) => Math.min(c + 1, results.length - 1));
          if (e.key === "ArrowUp") setCursor((c) => Math.max(c - 1, 0));
          if (e.key === "Enter" && results[cursor]) go(results[cursor].href);
        }}
        className="h-9 w-full rounded-lg border border-[#EAEAEA] bg-[#F7F7F7] pr-3 pl-9 text-sm outline-none focus:border-[#111] focus:bg-white"
      />
      {open && term && (
        <ul id="admin-search-results" role="listbox" className="absolute inset-x-0 top-11 z-50 rounded-lg border border-[#EAEAEA] bg-white p-1 shadow-lg">
          {results.length === 0 && <li className="px-3 py-2 text-sm text-[#666]">Nothing matches “{q}”.</li>}
          {results.map((r, i) => (
            <li key={r.href} role="option" aria-selected={i === cursor}>
              <button type="button" tabIndex={-1} onMouseDown={(e) => e.preventDefault()} onClick={() => go(r.href)} className={cn("flex w-full items-center justify-between gap-3 rounded-md px-3 py-2 text-left text-sm", i === cursor && "bg-[#F2F2F2]")}>
                <span className="truncate">{r.label}</span>
                <span className="text-xs text-[#666]">{r.hint}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function PublishDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const publish = useEditor((s) => s.publish);
  const publishing = useEditor((s) => s.publishing || s.saving);
  const dirty = useEditor((s) => s.dirty);
  const published = useEditor((s) => s.snapshot.publishedMeta);
  const [note, setNote] = useState("");
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <AdminDialogContent>
        <DialogHeader>
          <DialogTitle className="text-lg font-semibold">Publish to the live store?</DialogTitle>
          <DialogDescription className="text-sm leading-relaxed text-[#666]">
            Everything in the draft goes live for visitors right away: products, pages, design and settings.
            {dirty && " Your unsaved edits are saved first."} The current version is kept in Version history, so you can go back.
          </DialogDescription>
        </DialogHeader>
        <label className="block text-[13px] font-medium">
          What changed? (optional)
          <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} placeholder="New hero image, Diwali banner" className="mt-1.5 h-10 w-full rounded-lg border border-[#EAEAEA] px-3 text-sm font-normal outline-none focus:border-[#111]" />
        </label>
        <p className="text-xs text-[#666]">{published ? `Last published ${formatDateTime(published.updatedAt)} by ${published.updatedBy}` : "This will be the first published version."}</p>
        <div className="flex justify-end gap-2">
          <AdminButton variant="outline" onClick={onClose}>
            Cancel
          </AdminButton>
          <AdminButton
            disabled={publishing}
            onClick={async () => {
              if (await publish(note)) setNote("");
              onClose();
            }}
          >
            <Rocket /> {publishing ? "Publishing…" : "Publish now"}
          </AdminButton>
        </div>
      </AdminDialogContent>
    </Dialog>
  );
}

function PublishBar() {
  const pathname = usePathname();
  const pages = useEditor((s) => s.content.pages);
  const { dirty, saving, issues } = { dirty: useEditor((s) => s.dirty), saving: useEditor((s) => s.saving), issues: useEditor((s) => s.issues) };
  const pending = useEditor((s) => s.snapshot.hasUnpublishedChanges);
  const hasPublished = useEditor((s) => s.snapshot.publishedMeta !== null);
  const writable = useEditor((s) => s.snapshot.storage.writable);
  const save = useEditor((s) => s.save);
  const discard = useEditor((s) => s.discard);
  const [publishing, setPublishing] = useState(false);
  const [discarding, setDiscarding] = useState(false);

  // Ctrl/Cmd + S saves the draft from anywhere in the admin.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        void save();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [save]);

  const editedPage = pathname.startsWith("/admin/website/pages/") ? pages.find((p) => p.id === pathname.split("/").pop()) : undefined;
  const previewPath = editedPage ? pagePath(editedPage) : "/";
  const status = dirty ? "Unsaved changes" : pending ? (hasPublished ? "Draft saved, not published" : "Not published yet") : "Live store is up to date";
  return (
    <div className="flex items-center gap-1.5 sm:gap-2">
      <span role="status" className="hidden items-center gap-2 text-xs text-[#666] xl:flex">
        <span className={cn("size-2 rounded-full", dirty ? "bg-[#B54708]" : pending ? "border-2 border-[#111]" : "bg-[#111]")} />
        {issues.length ? `${issues.length} to fix` : status}
      </span>
      {(dirty || (pending && hasPublished)) && (
        <AdminButton variant="ghost" className="h-9 px-3 max-sm:hidden" onClick={() => setDiscarding(true)}>
          Discard
        </AdminButton>
      )}
      <AdminButton
        variant="outline"
        className="h-9 px-3"
        aria-label="Preview the draft in a new tab"
        onClick={async () => {
          // Open first (inside the click) so pop-up blockers allow it, then load once the draft is saved.
          const tab = window.open("about:blank", "_blank");
          if (dirty && !(await save())) return tab?.close();
          if (tab) tab.location.href = `/api/preview?path=${encodeURIComponent(previewPath)}`;
        }}
      >
        <Eye /> <span className="max-lg:hidden">Preview</span>
      </AdminButton>
      <AdminButton variant="outline" className="h-9 px-3" disabled={!dirty || saving || !writable} onClick={() => void save()}>
        {saving ? "Saving…" : "Save draft"}
      </AdminButton>
      <AdminButton className="h-9 px-3 sm:px-4" disabled={(!dirty && !pending) || !writable} onClick={() => setPublishing(true)}>
        Publish
      </AdminButton>
      <PublishDialog open={publishing} onClose={() => setPublishing(false)} />
      <ConfirmDialog
        open={discarding}
        onClose={() => setDiscarding(false)}
        onConfirm={async () => {
          await discard();
          setDiscarding(false);
        }}
        title="Discard all draft changes?"
        confirmLabel="Discard changes"
        danger
      >
        The draft goes back to the last published version. {hasPublished ? "" : "Nothing has been published yet, so there is no version to return to. "}This can&apos;t be undone.
      </ConfirmDialog>
    </div>
  );
}

export function pagePath(page: { slug: string; kind: string }) {
  return page.kind === "home" ? "/" : page.kind === "about" || page.kind === "contact" ? `/${page.slug}` : `/p/${page.slug}`;
}

function StatusBanners() {
  const issues = useEditor((s) => s.issues);
  const storage = useEditor((s) => s.snapshot.storage);
  return (
    <>
      {!storage.writable && <p className="border-b border-[#F0D9A8] bg-[#FFFAEB] px-4 py-2.5 text-sm text-[#6B4A00] sm:px-8">This deployment is read-only, so changes can&apos;t be saved. Connect Supabase (see the README) or edit on a writable server.</p>}
      {issues.length > 0 && (
        <div role="alert" className="border-b border-red-200 bg-red-50 px-4 py-3 text-sm text-[#B42318] sm:px-8">
          <p className="font-semibold">Nothing was saved yet. Fix {issues.length === 1 ? "this" : "these"} first:</p>
          <ul className="mt-1 list-disc space-y-0.5 pl-5">
            {issues.map((i) => (
              <li key={i}>{i}</li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}

/**
 * The open screen, or a message in its place while a developer has it turned off. The first render uses the
 * list the server read for this request; screens hold no data of their own, their actions check it again.
 */
function Screen({ children }: { children: React.ReactNode }) {
  const { can } = useAccess();
  return can(usePathname()) ? children : <SectionOff />;
}

export function AdminShell({ hidden, children }: { hidden: AdminSection[]; children: React.ReactNode }) {
  const developer = useEditor((s) => s.session.developer);
  const [menu, setMenu] = useState(false);
  const pathname = usePathname();
  // Builders use the full width beside the sidebar.
  const wide = /^\/admin\/website\/(homepage|pages\/|header|footer|design|preview)/.test(pathname);
  return (
    <AdminLive developer={developer} hidden={hidden}>
    <div className="min-h-dvh lg:grid lg:grid-cols-[248px_minmax(0,1fr)]">
      <a href="#admin-main" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:rounded-md focus:bg-[#111] focus:px-4 focus:py-2 focus:text-white">
        Skip to content
      </a>
      <aside className="sticky top-0 hidden h-dvh flex-col border-r border-[#EAEAEA] bg-white lg:flex">
        <Brand />
        <SideNav />
        <SideFooter />
      </aside>

      <Dialog open={menu} onOpenChange={setMenu}>
        <AdminDialogContent showCloseButton={false} className="top-0 left-0 flex h-dvh w-[280px] max-w-[85vw] translate-x-0 translate-y-0 flex-col gap-0 rounded-none p-0 sm:max-w-[280px]">
          <DialogTitle className="sr-only">Admin menu</DialogTitle>
          <div className="flex items-center justify-between pr-3">
            <Brand />
            <button type="button" onClick={() => setMenu(false)} className="inline-flex size-10 items-center justify-center rounded-md hover:bg-[#F2F2F2]" aria-label="Close menu">
              <X className="size-5" />
            </button>
          </div>
          <SideNav onNavigate={() => setMenu(false)} />
          <SideFooter />
        </AdminDialogContent>
      </Dialog>

      <div className="flex min-h-dvh min-w-0 flex-col">
        <header className="sticky top-0 z-40 flex h-16 items-center gap-2 border-b border-[#EAEAEA] bg-white px-3 sm:gap-4 sm:px-6">
          <button type="button" onClick={() => setMenu(true)} className="inline-flex size-10 shrink-0 items-center justify-center rounded-md hover:bg-[#F2F2F2] lg:hidden" aria-label="Open menu">
            <Menu className="size-5" />
          </button>
          <QuickSearch />
          <div className="ml-auto">
            <PublishBar />
          </div>
        </header>
        <StatusBanners />
        <main id="admin-main" className={cn("w-full flex-1", wide ? "p-3 sm:p-4" : "mx-auto max-w-[1320px] px-4 py-6 sm:px-8 sm:py-8")}>
          <Screen>{children}</Screen>
        </main>
      </div>
    </div>
    </AdminLive>
  );
}

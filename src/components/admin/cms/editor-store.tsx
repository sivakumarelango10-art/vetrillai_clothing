"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { toast } from "sonner";
import { createStore, useStore } from "zustand";
import { discardDraftAction, dropUploadsAction, publishAction, saveDraftAction } from "@/cms/actions";
import { uploadsIn } from "@/cms/media-usage";
import { call, showError } from "@/lib/call";
import type { EditorSnapshot } from "@/cms/snapshot";
import type { SiteContent } from "@/cms/schema";

/*
 * Admin editor state. Every module edits one working copy of the draft
 * document; "Save draft" persists it through a server action (which
 * re-validates and checks the revision), "Publish" promotes it live.
 */

export interface EditorState {
  content: SiteContent;
  snapshot: EditorSnapshot;
  session: { id: string; email: string; name: string; phone: string; developer: boolean };
  dirty: boolean;
  saving: boolean;
  publishing: boolean;
  issues: string[];
  /** Replace part of the content with an updater function. */
  update: (recipe: (c: SiteContent) => SiteContent) => void;
  save: () => Promise<boolean>;
  publish: (note: string) => Promise<boolean>;
  discard: () => Promise<boolean>;
  applySnapshot: (s: EditorSnapshot) => void;
}

type EditorStore = ReturnType<typeof makeStore>;

function makeStore(initial: EditorSnapshot, session: EditorState["session"]) {
  return createStore<EditorState>()((set, get) => ({
    content: initial.content,
    snapshot: initial,
    session,
    dirty: false,
    saving: false,
    publishing: false,
    issues: [],
    update: (recipe) => set((s) => ({ content: recipe(s.content), dirty: true })),
    applySnapshot: (snap) => set({ snapshot: snap, content: snap.content, dirty: false, issues: [] }),
    save: async () => {
      const { content, snapshot } = get();
      if (!snapshot.storage.writable) {
        toast.error("This deployment is read-only", { description: "Changes can't be saved here. Connect Supabase or edit locally." });
        return false;
      }
      if (get().saving) return false;
      set({ saving: true });
      const res = await call(saveDraftAction(content, snapshot.draftMeta.revision));
      set({ saving: false });
      if (!res.ok) {
        set({ issues: res.issues ?? [] });
        showError(res);
        return false;
      }
      // Edits made while the request was running stay in the editor, still marked unsaved.
      if (get().content === content) set({ snapshot: res.data, content: res.data.content, dirty: false, issues: [] });
      else set({ snapshot: res.data, issues: [] });
      toast.success("Draft saved", { description: "Preview it, then publish when you're ready." });
      return true;
    },
    publish: async (note) => {
      if (get().dirty && !(await get().save())) return false;
      const published = get().content;
      set({ publishing: true });
      const res = await call(publishAction(note));
      set({ publishing: false });
      if (!res.ok) {
        set({ issues: res.issues ?? [] });
        showError(res);
        return false;
      }
      if (get().content === published) set({ snapshot: res.data.snapshot, content: res.data.snapshot.content, dirty: false, issues: [] });
      else set({ snapshot: res.data.snapshot, issues: [] });
      toast.success("Published", { description: "Your changes are live on the storefront." });
      return true;
    },
    discard: async () => {
      const uploads = [...uploadsIn(get().content)];
      const res = await call(discardDraftAction());
      if (!res.ok) {
        showError(res);
        return false;
      }
      set({ snapshot: res.data, content: res.data.content, dirty: false, issues: [] });
      // Photos that were uploaded but never saved are known only here. The server keeps every file that is in use.
      if (uploads.length) void call(dropUploadsAction(uploads));
      toast("Draft discarded", { description: "The editor now matches the live site." });
      return true;
    },
  }));
}

const EditorContext = createContext<EditorStore | null>(null);

export function EditorProvider({ initial, session, children }: { initial: EditorSnapshot; session: EditorState["session"]; children: React.ReactNode }) {
  const [store] = useState(() => makeStore(initial, session));
  // Warn before leaving the admin with unsaved edits.
  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (store.getState().dirty) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [store]);
  return <EditorContext.Provider value={store}>{children}</EditorContext.Provider>;
}

/** The store itself, for code that needs the newest state after the screen was drawn. */
export function useEditorStore() {
  const store = useContext(EditorContext);
  if (!store) throw new Error("useEditorStore must be used inside <EditorProvider>");
  return store;
}

export function useEditor<T>(selector: (s: EditorState) => T): T {
  return useStore(useEditorStore(), selector);
}

/** Convenience: read + write a top-level slice of the content. */
export function useContentSlice<K extends keyof SiteContent>(key: K): [SiteContent[K], (value: SiteContent[K]) => void] {
  const value = useEditor((s) => s.content[key]);
  const update = useEditor((s) => s.update);
  return [value, (v) => update((c) => ({ ...c, [key]: v }))];
}

"use client";

import { useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { useRealtime, type LiveEvent } from "@/hooks/use-realtime";
import { call, showError } from "@/lib/call";
import type { AdminSection } from "@/lib/admin-sections";
import { setStockAction } from "@/server/actions/admin";
import type { ActionResult } from "@/types";
import { AccessContext, accessFor } from "../access";
import { useEditorStore } from "../cms/editor-store";
import { forgetMedia } from "../cms/use-media";
import { forgetReads, readAdmin, useFirstReads, useRead } from "./read";
import { announce, useTopics } from "./topics";

/* Live store data in the admin: one private channel feeds every screen that is open. */

/** Runs an admin action; a failure becomes a toast and returns null. */
export async function attempt<T>(request: Promise<ActionResult<T>>): Promise<{ data: T } | null> {
  const res = await call(request);
  if (res.ok) return { data: res.data };
  showError(res);
  return null;
}

/** A value that settles after typing stops. */
export function useDebounced<T>(value: T, ms = 300) {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const t = window.setTimeout(() => setSettled(value), ms);
    return () => window.clearTimeout(t);
  }, [value, ms]);
  return settled;
}

interface Stock {
  /** Live quantity by stock row (product id, or "productId:variantId"). Empty until loaded. */
  stock: Record<string, number>;
  error: string;
  /** When the numbers were read, 0 before that. */
  at: number;
  refresh: () => Promise<void>;
  /** `known`: the number in the store as far as the caller knows, brought up to date here. "changed": somebody bought or edited it meanwhile, so nothing was saved. */
  setStock: (id: string, quantity: number, known: { current: number }) => Promise<"saved" | "changed" | "failed">;
}
const StockContext = createContext<Stock>({ stock: {}, error: "", at: 0, refresh: async () => {}, setStock: async () => "failed" });
export const useStock = () => useContext(StockContext);

export function AdminLive({ developer, children }: { developer: boolean; children: React.ReactNode }) {
  const router = useRouter();
  const first = useFirstReads();
  const sections = useRead("sections", null, ["sections"]);
  const { reload: reloadSections } = sections;
  const names = (sections.data ?? first.sections).toSorted().join();
  const access = useMemo(() => accessFor(developer, new Set(names ? (names.split(",") as AdminSection[]) : []), reloadSections), [developer, names, reloadSections]);

  const { data, error, at, reload } = useRead("stock", null, ["inventory", "published"]);
  const stock = data ?? {};

  // Leaving the admin panel, also by signing out: nothing of it stays in memory.
  useEffect(
    () => () => {
      forgetReads();
      forgetMedia();
    },
    [],
  );

  // What somebody else (or this person on another device) saved or published appears here too, unless there are unsaved edits.
  const editor = useEditorStore();
  const syncEditor = async () => {
    const before = editor.getState();
    if (before.saving || before.publishing) return;
    const res = await readAdmin("snapshot", null);
    const now = editor.getState();
    if (!res.ok || now.saving || now.publishing || now.snapshot !== before.snapshot) return;
    const { draftMeta, publishedMeta } = now.snapshot;
    if (res.data.draftMeta.revision === draftMeta.revision && res.data.publishedMeta?.updatedAt === publishedMeta?.updatedAt) return;
    if (!now.dirty) return now.applySnapshot(res.data);
    if (res.data.draftMeta.revision !== draftMeta.revision) {
      toast.warning("The draft was changed somewhere else", { id: "draft-changed", duration: 20_000, description: "Your unsaved edits here can't be saved on top of it. Note them down, then reload this page." });
    }
  };
  useTopics(["draft", "published"], () => void syncEditor());

  const onEvent = (e: LiveEvent) => {
    announce(e.event);
    if (e.event === "order" && e.payload.created === true && access.can("/admin/orders")) {
      const id = String(e.payload.id);
      toast(`New order ${String(e.payload.number)}`, { id: `new-${id}`, action: { label: "Open", onClick: () => router.push(`/admin/orders?open=${id}`) } });
    }
  };
  useRealtime("admin", onEvent, () => announce());

  const setStock: Stock["setStock"] = async (id, quantity, known) => {
    const res = await attempt(setStockAction(id, quantity, known.current));
    if (res) known.current = res.data.quantity;
    if (res && !res.data.changed) toast.warning("The stock changed while you were editing", { description: `It is now ${res.data.quantity}. Check it and change it again.` });
    await reload();
    return !res ? "failed" : res.data.changed ? "saved" : "changed";
  };
  return (
    <AccessContext.Provider value={access}>
      <StockContext.Provider value={{ stock, error, at, refresh: reload, setStock }}>{children}</StockContext.Provider>
    </AccessContext.Provider>
  );
}

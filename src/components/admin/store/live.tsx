"use client";

import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { useRealtime, type LiveEvent } from "@/hooks/use-realtime";
import { call, showError } from "@/lib/call";
import type { AdminSection } from "@/lib/admin-sections";
import { hiddenSectionsAction, setStockAction, stockAction } from "@/server/actions/admin";
import type { ActionResult } from "@/types";
import { AccessContext, accessFor } from "../access";

/* Live store data in the admin: one private channel feeds every screen that is open. */

type Topic = "order" | "inventory" | "customer" | "published" | "inbox" | "sections";
type Listener = { topics: Topic[]; run: () => void };

const listeners = new Set<Listener>();
/** Runs an admin action; a failure becomes a toast and returns null. */
export async function attempt<T>(request: Promise<ActionResult<T>>): Promise<{ data: T } | null> {
  const res = await call(request);
  if (res.ok) return { data: res.data };
  showError(res);
  return null;
}

/** Loads data for `key`, and again whenever one of the topics changes. Late answers for an old key are dropped. */
export function useRemote<T>(key: string, load: () => Promise<ActionResult<T>>, topics: Topic[] = []) {
  const [state, setState] = useState<{ key: string | null; data: T | null; error: string; at: number }>({ key: null, data: null, error: "", at: 0 });
  const latest = useRef({ load, seq: 0, run: Promise.resolve() });
  useEffect(() => {
    latest.current.load = load;
  });
  const reload = useCallback(() => {
    const seq = ++latest.current.seq;
    const run = async (): Promise<void> => {
      const res = await call(latest.current.load());
      // Overtaken by a newer request: done when that one is, so the caller never goes on with old data.
      if (seq !== latest.current.seq) return latest.current.run;
      setState((s) => (res.ok ? { key, data: res.data, error: "", at: Date.now() } : { ...s, key, error: res.error }));
    };
    return (latest.current.run = run());
  }, [key]);
  const watched = topics.join();
  useEffect(() => {
    void reload();
    let timer = 0;
    // A burst of events (one order touches several rows) becomes a single request.
    const listener: Listener = {
      topics: watched.split(",") as Topic[],
      run: () => {
        window.clearTimeout(timer);
        timer = window.setTimeout(() => void reload(), 600);
      },
    };
    listeners.add(listener);
    return () => {
      window.clearTimeout(timer);
      listeners.delete(listener);
    };
  }, [reload, watched]);
  /** `at`: when the data arrived. */
  return { data: state.data, error: state.error, at: state.at, loading: state.key !== key, reload };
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

export function AdminLive({ developer, hidden: initial, children }: { developer: boolean; hidden: AdminSection[]; children: React.ReactNode }) {
  const router = useRouter();
  const sections = useRemote("sections", hiddenSectionsAction, ["sections"]);
  const { reload: reloadSections } = sections;
  const names = (sections.data ?? initial).toSorted().join();
  const access = useMemo(() => accessFor(developer, new Set(names ? (names.split(",") as AdminSection[]) : []), reloadSections), [developer, names, reloadSections]);

  // Catches up on a change made while this tab was asleep.
  useEffect(() => {
    const onVisible = () => document.visibilityState === "visible" && void reloadSections();
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [reloadSections]);

  const { data, error, at, reload } = useRemote("stock", stockAction, ["inventory", "published"]);
  const stock = data ?? {};

  const onEvent = (e: LiveEvent) => {
    for (const l of listeners) if (l.topics.includes(e.event as Topic)) l.run();
    if (e.event === "order" && e.payload.created === true && access.can("/admin/orders")) {
      const id = String(e.payload.id);
      toast(`New order ${String(e.payload.number)}`, { id: `new-${id}`, action: { label: "Open", onClick: () => router.push(`/admin/orders?open=${id}`) } });
    }
  };
  useRealtime("admin", onEvent, () => listeners.forEach((l) => l.run()));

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

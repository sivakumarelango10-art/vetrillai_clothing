"use client";

import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { useRealtime, type LiveEvent } from "@/hooks/use-realtime";
import { setStockAction, stockAction } from "@/server/actions/admin";
import type { ActionResult } from "@/types";

/* Live store data in the admin: one private channel feeds every screen that is open. */

type Topic = "order" | "inventory" | "customer" | "published" | "inbox";
type Listener = { topics: Topic[]; run: () => void };

const listeners = new Set<Listener>();
const offline = (e: unknown): { ok: false; error: string } => {
  console.error("[admin] request failed", e);
  return { ok: false, error: "The server couldn't be reached. Check your connection and try again." };
};

/** Runs an admin action; a failure becomes a toast and returns null. */
export async function attempt<T>(request: Promise<ActionResult<T>>): Promise<{ data: T } | null> {
  const res = await request.catch(offline);
  if (res.ok) return { data: res.data };
  toast.error(res.error);
  return null;
}

/** Loads data for `key`, and again whenever one of the topics changes. Late answers for an old key are dropped. */
export function useRemote<T>(key: string, load: () => Promise<ActionResult<T>>, topics: Topic[] = []) {
  const [state, setState] = useState<{ key: string | null; data: T | null; error: string }>({ key: null, data: null, error: "" });
  const latest = useRef({ load, seq: 0 });
  useEffect(() => {
    latest.current.load = load;
  });
  const reload = useCallback(async () => {
    const seq = ++latest.current.seq;
    const res = await latest.current.load().catch(offline);
    if (seq !== latest.current.seq) return;
    setState((s) => (res.ok ? { key, data: res.data, error: "" } : { key, data: s.data, error: res.error }));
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
  return { data: state.data, error: state.error, loading: state.key !== key, reload };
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
  setStock: (id: string, quantity: number) => Promise<void>;
}
const StockContext = createContext<Stock>({ stock: {}, error: "", setStock: async () => {} });
export const useStock = () => useContext(StockContext);

export function AdminLive({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { data, error, reload } = useRemote("stock", stockAction, ["inventory", "published"]);
  const stock = data ?? {};

  const onEvent = (e: LiveEvent) => {
    for (const l of listeners) if (l.topics.includes(e.event as Topic)) l.run();
    if (e.event === "order" && e.payload.created === true) {
      const id = String(e.payload.id);
      toast(`New order ${String(e.payload.number)}`, { id: `new-${id}`, action: { label: "Open", onClick: () => router.push(`/admin/orders?open=${id}`) } });
    }
  };
  useRealtime("admin", onEvent, () => listeners.forEach((l) => l.run()));

  const setStock = async (id: string, quantity: number) => {
    const res = await attempt(setStockAction(id, quantity, stock[id] ?? 0));
    if (res && !res.data.changed) toast.warning("The stock changed while you were typing", { description: `It is now ${res.data.quantity}. Check it and save again.` });
    else if (res) toast.success("Stock updated", { description: "The store shows it right away." });
    await reload();
  };
  return <StockContext.Provider value={{ stock, error, setStock }}>{children}</StockContext.Provider>;
}

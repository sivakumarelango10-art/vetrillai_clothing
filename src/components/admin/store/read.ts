"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { call } from "@/lib/call";
import { errorInfo, type ApiErrorBody } from "@/lib/errors";
import type { ReadInput, ReadName, ReadResult } from "@/server/admin-reads";
import type { ActionResult } from "@/types";
import { useTopics, type Topic } from "./topics";

/* What the admin screens show. Requests run side by side, and a screen that was open before shows its last data at once. */

async function request<N extends ReadName>(name: N, input: ReadInput<N>): Promise<ActionResult<ReadResult<N>>> {
  const res = await fetch(`/api/admin/${name}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(input) });
  // A host in front of the app can answer with a page of its own instead of ours.
  const body = (await res.json().catch(() => null)) as { data?: ReadResult<N>; error?: ApiErrorBody["error"] } | null;
  if (res.ok && body && "data" in body) return { ok: true, data: body.data as ReadResult<N> };
  const { code, message, requestId } = body?.error ?? { ...errorInfo(res.ok ? 502 : res.status), requestId: undefined };
  return { ok: false, code, error: message, ...(res.status >= 500 ? { reference: requestId } : {}) };
}

export const readAdmin = <N extends ReadName>(name: N, input: ReadInput<N>) => call(request(name, input));

/** What the server read together with the page, so the first screen has its numbers before it asks for anything. */
export type FirstReads = { sections: ReadResult<"sections">; stock: ReadResult<"stock"> | null; dashboard: ReadResult<"dashboard"> | null };
const First = createContext<FirstReads>({ sections: [], stock: null, dashboard: null });
export const FirstReadsProvider = First.Provider;
export const useFirstReads = () => useContext(First);

interface Held {
  data: unknown;
  at: number;
}
/** More than anybody has open; searches would otherwise pile up. */
const KEEP = 60;
let held = new Map<string, Held>();

/** On signing out, so the next person on this device finds nothing. Answers still on their way go to the old map. */
export function forgetReads() {
  held = new Map();
}

function keep(into: Map<string, Held>, key: string, value: Held) {
  into.delete(key);
  into.set(key, value);
  if (into.size > KEEP) into.delete(into.keys().next().value!);
}

/** The person may no longer see this, so what they saw before goes as well. */
const refused = (code?: string) => code === "UNAUTHENTICATED" || code === "ACCESS_DENIED";

/** Loads one admin read, and again whenever one of the topics changes. Late answers for an old input are dropped. */
export function useRead<N extends ReadName>(name: N, input: ReadInput<N>, topics: Topic[] = []) {
  type Data = ReadResult<N>;
  const initial = ((useFirstReads() as Partial<Record<ReadName, unknown>>)[name] ?? null) as Data | null;
  const key = `${name}:${JSON.stringify(input)}`;
  const [state, setState] = useState<{ key: string | null; data: Data | null; error: string; at: number }>({ key: null, data: initial, error: "", at: initial === null ? 0 : 1 });
  const latest = useRef({ input, seq: 0, run: Promise.resolve() });
  useEffect(() => {
    latest.current.input = input;
  });
  const reload = useCallback(() => {
    const seq = ++latest.current.seq;
    const into = held;
    const run = async (): Promise<void> => {
      const res = await readAdmin(name, latest.current.input);
      if (res.ok) keep(into, key, { data: res.data, at: Date.now() });
      else if (refused(res.code)) into.delete(key);
      // Overtaken by a newer request: done when that one is, so the caller never goes on with old data.
      if (seq !== latest.current.seq) return latest.current.run;
      setState((s) => (res.ok ? { key, data: res.data, error: "", at: Date.now() } : { ...(refused(res.code) ? { data: null, at: 0 } : s), key, error: res.error }));
    };
    return (latest.current.run = run());
  }, [name, key]);
  useEffect(() => {
    void reload();
  }, [reload]);
  useTopics(topics, () => void reload());
  const before = state.key === key ? undefined : held.get(key);
  /** `at`: when the data arrived (1: together with the page, 0: not yet). */
  return { data: before ? (before.data as Data) : state.data, error: before ? "" : state.error, at: before?.at ?? state.at, loading: state.key !== key, reload };
}

"use client";

import { useEffect, useRef } from "react";

/* What the admin's live channel can announce (src/components/admin/store/live.tsx), and who wants to hear of it. */

export type Topic = "order" | "inventory" | "customer" | "published" | "draft" | "media" | "inbox" | "sections" | "errors";
type Listener = { topics: Topic[]; run: () => void };

const listeners = new Set<Listener>();

/** Runs everything that waits for this topic; without one, everything (after a lost connection). */
export function announce(topic?: string) {
  for (const l of listeners) if (!topic || l.topics.includes(topic as Topic)) l.run();
}

/** Runs something whenever one of the topics changes. A burst of events (one order touches several rows) becomes one run. */
export function useTopics(topics: Topic[], run: () => void) {
  const latest = useRef(run);
  useEffect(() => {
    latest.current = run;
  });
  const watched = topics.join();
  useEffect(() => {
    let timer = 0;
    const listener: Listener = {
      topics: watched.split(",") as Topic[],
      run: () => {
        window.clearTimeout(timer);
        timer = window.setTimeout(() => latest.current(), 250);
      },
    };
    listeners.add(listener);
    return () => {
      window.clearTimeout(timer);
      listeners.delete(listener);
    };
  }, [watched]);
}

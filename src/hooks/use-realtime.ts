"use client";

import { useEffect, useRef } from "react";

export interface LiveEvent {
  event: string;
  payload: Record<string, unknown>;
}

/** Hidden for longer than this, a phone may have cut the connection without telling the page. */
const ASLEEP = 20_000;

/**
 * Listens to one private channel. Row level security on the server decides who may join.
 * The connection library loads only when the page is idle, reconnects by itself, and
 * `onReconnect` lets the page catch up on anything it missed, also after a phone had put the tab to sleep.
 */
export function useRealtime(topic: string | null, onEvent: (e: LiveEvent) => void, onReconnect?: () => void) {
  const handlers = useRef({ onEvent, onReconnect });
  useEffect(() => {
    handlers.current = { onEvent, onReconnect };
  });

  useEffect(() => {
    if (!topic || !process.env.NEXT_PUBLIC_SUPABASE_URL) return;
    let stop: (() => void) | null = null;
    let cancelled = false;
    let hiddenAt = 0;
    const onVisibility = () => {
      if (document.visibilityState === "hidden") hiddenAt = Date.now();
      else if (hiddenAt && Date.now() - hiddenAt > ASLEEP) handlers.current.onReconnect?.();
    };
    document.addEventListener("visibilitychange", onVisibility);
    const start = async () => {
      const { createClient } = await import("@/utils/supabase/client");
      if (cancelled) return;
      const supabase = createClient();
      await supabase.realtime.setAuth();
      if (cancelled) return;
      let joined = false;
      let lost = false;
      const channel = supabase.channel(topic, { config: { private: true } });
      channel.on("broadcast", { event: "*" }, (m) => handlers.current.onEvent({ event: m.event, payload: (m.payload ?? {}) as Record<string, unknown> })).subscribe((status) => {
        if (status === "SUBSCRIBED") {
          if (joined && lost) handlers.current.onReconnect?.();
          joined = true;
          lost = false;
        } else if (joined) lost = true;
      });
      stop = () => void supabase.removeChannel(channel);
    };
    const run = () => void start().catch((e) => console.warn("Live updates are unavailable", e));
    const idle = typeof window.requestIdleCallback === "function";
    const handle = idle ? window.requestIdleCallback(run, { timeout: 5000 }) : window.setTimeout(run, 2000);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisibility);
      if (idle) window.cancelIdleCallback(handle);
      else window.clearTimeout(handle);
      stop?.();
    };
  }, [topic]);
}

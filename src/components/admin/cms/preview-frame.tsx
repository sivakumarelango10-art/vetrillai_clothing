"use client";

import { ExternalLink, Monitor, RefreshCw, Smartphone, Tablet } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { PREVIEW_MESSAGE } from "@/cms/client/site-context";
import { toPublicContent } from "@/cms/public";
import { forStorefront } from "@/cms/storefront-view";
import { cn } from "@/lib/utils";
import { useEditor } from "./editor-store";

export type Device = "desktop" | "tablet" | "mobile";
const WIDTHS: Record<Device, number> = { desktop: 1280, tablet: 820, mobile: 390 };

/**
 * Live storefront preview. The iframe loads the real site in Draft Mode
 * (/api/preview enables it for signed-in admins), and every unsaved edit is
 * posted to it so changes appear instantly — before saving or publishing.
 */
export function PreviewFrame({ path = "/", scrollTo, className, toolbar = true, onSelect }: { path?: string; scrollTo?: string | null; className?: string; toolbar?: boolean; /** Click a section in the preview to select it. */ onSelect?: (sectionId: string) => void }) {
  const content = useEditor((s) => s.content);
  const frame = useRef<HTMLIFrameElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [device, setDevice] = useState<Device>("desktop");
  const [scale, setScale] = useState(1);
  const [nonce, setNonce] = useState(0);
  const [ready, setReady] = useState(false);
  const src = `/api/preview?path=${encodeURIComponent(path)}`;
  const [prevSrc, setPrevSrc] = useState(src);
  if (prevSrc !== src) {
    setPrevSrc(src);
    setReady(false);
  }

  const post = useCallback(() => {
    frame.current?.contentWindow?.postMessage({ type: PREVIEW_MESSAGE, content: toPublicContent(forStorefront(content, { preview: true, now: Date.now() })) }, window.location.origin);
  }, [content]);

  // Re-send the working copy whenever it changes (debounced).
  useEffect(() => {
    if (!ready) return;
    const t = setTimeout(post, 180);
    return () => clearTimeout(t);
  }, [post, ready]);

  useEffect(() => {
    const onMsg = (e: MessageEvent) => {
      if (e.origin !== window.location.origin || e.source !== frame.current?.contentWindow) return;
      if (e.data?.type === `${PREVIEW_MESSAGE}:ready`) {
        setReady(true);
        post();
        if (onSelect) frame.current?.contentWindow?.postMessage({ type: `${PREVIEW_MESSAGE}:edit` }, window.location.origin);
      } else if (e.data?.type === `${PREVIEW_MESSAGE}:select` && typeof e.data.id === "string") onSelect?.(e.data.id);
    };
    window.addEventListener("message", onMsg);
    return () => window.removeEventListener("message", onMsg);
  }, [post, onSelect]);

  // Wait for the debounced content first, so newly added sections exist before scrolling to them.
  useEffect(() => {
    if (!scrollTo || !ready) return;
    const t = setTimeout(() => frame.current?.contentWindow?.postMessage({ type: `${PREVIEW_MESSAGE}:scroll`, id: scrollTo }, window.location.origin), 350);
    return () => clearTimeout(t);
  }, [scrollTo, ready]);

  // Fit the chosen device width into the available space.
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => setScale(Math.min(1, (el.clientWidth - 24) / WIDTHS[device]));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [device]);

  const width = WIDTHS[device];
  return (
    <div className={cn("flex min-h-0 flex-col overflow-hidden rounded-xl border border-[#EAEAEA] bg-white", className)}>
      {toolbar && (
        <div className="flex items-center gap-2 border-b border-[#EAEAEA] px-3 py-2">
          <div className="flex rounded-lg bg-[#F2F2F2] p-0.5" role="radiogroup" aria-label="Preview device">
            {(
              [
                ["desktop", Monitor],
                ["tablet", Tablet],
                ["mobile", Smartphone],
              ] as const
            ).map(([d, Icon]) => (
              <button key={d} type="button" role="radio" aria-checked={device === d} aria-label={`${d} preview`} onClick={() => setDevice(d)} className={cn("inline-flex size-8 items-center justify-center rounded-md transition-colors", device === d ? "bg-white text-[#111] shadow-sm" : "text-[#666] hover:text-[#111]")}>
                <Icon className="size-4" />
              </button>
            ))}
          </div>
          <span className="min-w-0 flex-1 truncate text-xs text-[#666]">
            Draft preview · {path} · {width}px
          </span>
          <button type="button" onClick={() => { setReady(false); setNonce((n) => n + 1); }} className="inline-flex size-8 items-center justify-center rounded-md text-[#666] hover:bg-[#F2F2F2] hover:text-[#111]" aria-label="Reload preview">
            <RefreshCw className="size-4" />
          </button>
          <a href={src} target="_blank" rel="noreferrer" className="inline-flex size-8 items-center justify-center rounded-md text-[#666] hover:bg-[#F2F2F2] hover:text-[#111]" aria-label="Open preview in a new tab">
            <ExternalLink className="size-4" />
          </a>
        </div>
      )}
      <div ref={box} className="relative min-h-0 flex-1 overflow-hidden bg-[#F7F7F7]">
        <div className="absolute top-3 left-1/2 origin-top" style={{ width, transform: `translateX(-50%) scale(${scale})`, height: `calc((100% - 24px) / ${scale})` }}>
          <iframe key={`${src}-${nonce}`} ref={frame} src={src} title="Storefront preview" className="h-full w-full rounded-lg border border-[#EAEAEA] bg-white shadow-sm" />
        </div>
        {!ready && <div className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 rounded-full bg-[#111] px-3 py-1 text-xs text-white">Loading preview…</div>}
      </div>
    </div>
  );
}

"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";
import type { SiteContent } from "../schema";
import type { StorefrontContent } from "../storefront-view";
import { STARTING_FOLLOWERS } from "@/lib/followers";
import { themeToCss } from "../theme/css";

/*
 * Storefront content context. Server components load the published content
 * (or the draft in preview) and hand it to this provider, so client components
 * — header, cart, search, product cards — read the same CMS data.
 * In preview mode the admin editor can push unsaved changes via postMessage
 * for an instant live preview; the message is accepted only from this origin.
 */

interface SiteState {
  content: StorefrontContent;
  followers: number;
  preview: boolean;
}

const SiteContext = createContext<SiteState | null>(null);

export const PREVIEW_MESSAGE = "vetrillai:cms-preview";

/** A section can render separate desktop and mobile elements: use the one on screen. */
function visibleSection(id: string) {
  const all = [...document.querySelectorAll<HTMLElement>(`[data-section-id="${CSS.escape(id)}"]`)];
  return all.find((el) => el.offsetParent !== null || el.getClientRects().length > 0) ?? null;
}

export function SiteProvider({ content, preview, children }: { content: StorefrontContent; preview: boolean; children: React.ReactNode }) {
  const [override, setOverride] = useState<SiteContent | null>(null);
  const [selectable, setSelectable] = useState(false);
  const [prev, setPrev] = useState(content);
  if (prev !== content) {
    setPrev(content);
    setOverride(null);
  }

  useEffect(() => {
    if (!preview) return;
    let read: typeof import("./live-content").readLiveContent | undefined;
    let left = false;
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== window.location.origin) return;
      if (e.data?.type === `${PREVIEW_MESSAGE}:scroll` && typeof e.data.id === "string") {
        visibleSection(e.data.id)?.scrollIntoView({ behavior: "smooth", block: "start" });
        return;
      }
      if (e.data?.type === `${PREVIEW_MESSAGE}:edit`) {
        setSelectable(true);
        return;
      }
      if (e.data?.type !== PREVIEW_MESSAGE || !read) return;
      const next = read;
      setOverride((current) => next(e.data.content, current));
    };
    window.addEventListener("message", onMessage);
    void import("./live-content").then((m) => {
      if (left) return;
      read = m.readLiveContent;
      // Tell the editor we're ready to receive live changes.
      window.parent?.postMessage({ type: `${PREVIEW_MESSAGE}:ready` }, window.location.origin);
    });
    return () => {
      left = true;
      window.removeEventListener("message", onMessage);
    };
  }, [preview]);

  // Inside the page builder, clicking a section selects it for editing instead of following links.
  useEffect(() => {
    if (!selectable) return;
    const onClick = (e: MouseEvent) => {
      const target = e.target as Element | null;
      const id = target?.closest<HTMLElement>("[data-section-id]")?.dataset.sectionId;
      if (!id && !target?.closest("a")) return;
      e.preventDefault();
      e.stopPropagation();
      if (id) window.parent?.postMessage({ type: `${PREVIEW_MESSAGE}:select`, id }, window.location.origin);
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [selectable]);

  const value = useMemo(() => ({ content: override ?? content, followers: content.followers ?? STARTING_FOLLOWERS, preview }), [override, content, preview]);
  return (
    <SiteContext.Provider value={value}>
      {selectable && <style>{`[data-section-id]{cursor:pointer}[data-section-id]:hover{outline:3px solid #111;outline-offset:-3px}`}</style>}
      {children}
    </SiteContext.Provider>
  );
}

function useSiteState() {
  const ctx = useContext(SiteContext);
  if (!ctx) throw new Error("useSite must be used inside <SiteProvider>");
  return ctx;
}

export const useSite = () => useSiteState().content;
/** Unsaved changes in the preview replace the content, so the count is read from what the server sent. */
export const useFollowers = () => useSiteState().followers;
export const usePreview = () => useSiteState().preview;
export const useCatalog = () => useSiteState().content.catalog;
/** Every published product, also the sold-out ones that no list shows: for bags and wishlists, never for lists. */
export function useKnownProducts() {
  const { catalog, soldOut } = useSiteState().content;
  return useMemo(() => (soldOut?.length ? [...catalog.products, ...soldOut] : catalog.products), [catalog.products, soldOut]);
}
export const useSettings = () => useSiteState().content.settings;
export const useBadges = () => useSiteState().content.badges;
export const useTheme = () => useSiteState().content.theme;

/** Theme tokens as CSS variables; re-renders live in preview. */
export function ThemeStyle() {
  const theme = useTheme();
  const css = useMemo(() => themeToCss(theme), [theme]);
  return <style data-cms-theme dangerouslySetInnerHTML={{ __html: css }} />;
}

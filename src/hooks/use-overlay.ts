"use client";

import { useEffect, useRef } from "react";

/* Shared behaviour for drawers, sheets and full-screen overlays. */

let lockCount = 0;

/** Locks page scroll while `locked` is true. Ref-counted so nested overlays don't fight. */
export function useLockScroll(locked: boolean) {
  useEffect(() => {
    if (!locked) return;
    lockCount += 1;
    const html = document.documentElement;
    const scrollbar = window.innerWidth - html.clientWidth;
    if (lockCount === 1) {
      html.style.overflow = "hidden";
      if (scrollbar > 0) html.style.paddingRight = `${scrollbar}px`;
    }
    return () => {
      lockCount -= 1;
      if (lockCount === 0) {
        html.style.overflow = "";
        html.style.paddingRight = "";
      }
    };
  }, [locked]);
}

/** Calls `onClose` when Escape is pressed while active. */
export function useEscape(active: boolean, onClose: () => void) {
  const cb = useRef(onClose);
  useEffect(() => {
    cb.current = onClose;
  });
  useEffect(() => {
    if (!active) return;
    const fn = (e: KeyboardEvent) => e.key === "Escape" && cb.current();
    window.addEventListener("keydown", fn);
    return () => window.removeEventListener("keydown", fn);
  }, [active]);
}

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Moves focus into the container when it opens, keeps Tab inside it,
 * and returns focus to the previously focused element on close.
 */
export function useFocusTrap<T extends HTMLElement>(active: boolean) {
  const ref = useRef<T>(null);
  useEffect(() => {
    if (!active) return;
    const previous = document.activeElement as HTMLElement | null;
    const node = ref.current;
    const t = window.setTimeout(() => {
      const first = node?.querySelector<HTMLElement>("[data-autofocus]") ?? node?.querySelector<HTMLElement>(FOCUSABLE);
      first?.focus({ preventScroll: true });
    }, 60);
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Tab" || !node) return;
      const items = [...node.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => el.offsetParent !== null);
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(t);
      document.removeEventListener("keydown", onKey);
      previous?.focus?.({ preventScroll: true });
    };
  }, [active]);
  return ref;
}

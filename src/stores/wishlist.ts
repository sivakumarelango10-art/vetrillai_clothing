"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { call, showError } from "@/lib/call";
import { clearWishlistAction, setWishlistAction, syncWishlistAction } from "@/server/actions/shop";
import type { ActionResult } from "@/types";

/*
 * Saved on this device for visitors, and in the account once signed in.
 * `owner` is the account this list belongs to.
 */
interface WishlistState {
  ids: string[];
  owner: string | null;
  toggle: (id: string) => boolean;
  remove: (id: string) => void;
  clear: () => void;
  /** Called when someone signs in or out on this device. */
  setOwner: (userId: string | null) => Promise<void>;
}

/** One change at a time, so quick taps reach the server in the order they were made. */
let queue: Promise<unknown> = Promise.resolve();
function save(request: () => Promise<ActionResult<unknown>>, undo: () => void) {
  queue = queue.then(async () => {
    const r = await call(request());
    if (r.ok) return;
    undo();
    showError(r, "Your wishlist couldn't be saved");
  });
}

export const useWishlist = create<WishlistState>()(
  persist(
    (set, get) => {
      const change = (id: string, on: boolean) => {
        const before = get().ids;
        set({ ids: on ? [id, ...before.filter((x) => x !== id)] : before.filter((x) => x !== id) });
        if (!get().owner) return;
        // Undo only this piece: others may have been added or removed since.
        save(
          () => setWishlistAction(id, on),
          () => set({ ids: on ? get().ids.filter((x) => x !== id) : [id, ...get().ids.filter((x) => x !== id)] }),
        );
      };
      return {
        ids: [],
        owner: null,
        toggle: (id) => {
          const on = !get().ids.includes(id);
          change(id, on);
          return on;
        },
        remove: (id) => change(id, false),
        clear: () => {
          const before = get().ids;
          set({ ids: [] });
          if (!get().owner) return;
          save(clearWishlistAction, () => set({ ids: before }));
        },
        setOwner: async (userId) => {
          const { owner, ids } = get();
          if (!userId) {
            // Someone signed out: don't leave their list on a shared device.
            if (owner) set({ ids: [], owner: null });
            return;
          }
          // A visitor's list joins the account; another account's list never does.
          const r = await call(syncWishlistAction(owner === null ? ids : []));
          if (r.ok) set({ ids: r.data, owner: userId });
          else if (owner && owner !== userId) set({ ids: [], owner: null });
        },
      };
    },
    { name: "vetrillai-wishlist", storage: createJSONStorage(() => localStorage), skipHydration: true },
  ),
);

interface RecentState {
  slugs: string[];
  push: (slug: string) => void;
}

export const useRecentlyViewed = create<RecentState>()(
  persist(
    (set, get) => ({
      slugs: [],
      push: (slug) => set({ slugs: [slug, ...get().slugs.filter((s) => s !== slug)].slice(0, 12) }),
    }),
    { name: "vetrillai-recent", storage: createJSONStorage(() => localStorage), skipHydration: true },
  ),
);

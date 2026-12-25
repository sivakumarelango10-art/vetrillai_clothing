"use client";

import { create } from "zustand";

interface UIState {
  cartOpen: boolean;
  searchOpen: boolean;
  menuOpen: boolean;
  hydrated: boolean;
  setCartOpen: (v: boolean) => void;
  setSearchOpen: (v: boolean) => void;
  setMenuOpen: (v: boolean) => void;
  setHydrated: () => void;
}

export const useUI = create<UIState>()((set) => ({
  cartOpen: false,
  searchOpen: false,
  menuOpen: false,
  hydrated: false,
  setCartOpen: (cartOpen) => set({ cartOpen, searchOpen: false, menuOpen: false }),
  setSearchOpen: (searchOpen) => set({ searchOpen, cartOpen: false, menuOpen: false }),
  setMenuOpen: (menuOpen) => set({ menuOpen }),
  setHydrated: () => set({ hydrated: true }),
}));

/**
 * Who is signed in on this device, for labels and live updates only.
 * It gives no access to anything: the server checks the session on every request.
 */
export const useSession = create<{ userId: string | null; setUserId: (userId: string | null) => void }>()((set) => ({
  userId: null,
  setUserId: (userId) => set({ userId }),
}));

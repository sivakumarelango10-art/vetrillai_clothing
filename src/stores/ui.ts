"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { UserProfile } from "@/types";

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

/** Mock session — replace with Supabase Auth session in the next phase. */
interface AuthState {
  user: UserProfile | null;
  setUser: (u: UserProfile | null) => void;
  updateProfile: (p: Partial<UserProfile>) => void;
  signOut: () => void;
}

export const useAuth = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      setUser: (user) => set({ user }),
      updateProfile: (p) => {
        const u = get().user;
        if (u) set({ user: { ...u, ...p } });
      },
      signOut: () => set({ user: null }),
    }),
    { name: "vetrillai-session", storage: createJSONStorage(() => localStorage), skipHydration: true },
  ),
);

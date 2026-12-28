"use client";

import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useUI } from "@/stores/ui";

/* The bag, the search and the phone menu are closed when a page opens. They load once the page has settled,
   or at once when somebody opens one earlier. */
const CartDrawer = dynamic(() => import("../cart/cart-drawer").then((m) => m.CartDrawer), { ssr: false });
const SearchOverlay = dynamic(() => import("./overlays").then((m) => m.SearchOverlay), { ssr: false });
const MobileMenu = dynamic(() => import("./mobile-menu").then((m) => m.MobileMenu), { ssr: false });

export function LazyPanels() {
  const wanted = useUI((s) => s.cartOpen || s.searchOpen || s.menuOpen);
  const [settled, setSettled] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setSettled(true), 2500);
    return () => clearTimeout(t);
  }, []);

  // Going to another page closes whatever is open. Here and not in the panels: one that loads because it was opened must stay open.
  const pathname = usePathname();
  useEffect(() => useUI.setState({ cartOpen: false, searchOpen: false, menuOpen: false }), [pathname]);

  if (!wanted && !settled) return null;
  return (
    <>
      <CartDrawer />
      <SearchOverlay />
      <MobileMenu />
    </>
  );
}

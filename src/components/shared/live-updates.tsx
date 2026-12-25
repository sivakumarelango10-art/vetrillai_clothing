"use client";

import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef } from "react";
import { toast } from "sonner";
import { useCatalog } from "@/cms/client/site-context";
import { useRealtime, type LiveEvent } from "@/hooks/use-realtime";
import { STATUS_LABEL } from "@/lib/order-status";
import { useCart } from "@/stores/cart";
import { useSession, useUI } from "@/stores/ui";
import { useWishlist } from "@/stores/wishlist";
import type { OrderStatus } from "@/types";

/** Refreshes the page once for a burst of events, at a slightly different moment for each visitor. */
function useSoftRefresh() {
  const router = useRouter();
  const timer = useRef<number | null>(null);
  useEffect(() => () => void (timer.current && window.clearTimeout(timer.current)), []);
  return useCallback(
    (maxDelay: number, minDelay = 300) => {
      if (timer.current) return;
      timer.current = window.setTimeout(() => {
        timer.current = null;
        router.refresh();
      }, minDelay + Math.random() * maxDelay);
    },
    [router],
  );
}

/** Keeps the storefront current: signed-in state, wishlist, stock, published changes and order updates. */
export function LiveUpdates() {
  const pathname = usePathname();
  const hydrated = useUI((s) => s.hydrated);
  const userId = useSession((s) => s.userId);
  const setUserId = useSession((s) => s.setUserId);
  const { products } = useCatalog();
  const refresh = useSoftRefresh();

  // Signing in and out happens on the server, so look again after every page change.
  useEffect(() => {
    if (!process.env.NEXT_PUBLIC_SUPABASE_URL) return;
    // Visitors who never signed in have no session cookie: nothing to load.
    if (!/(?:^|;\s*)sb-[^=]*auth-token/.test(document.cookie)) return setUserId(null);
    let live = true;
    import("@/utils/supabase/client")
      .then(({ createClient }) => createClient().auth.getSession())
      .then(({ data }) => live && setUserId(data.session?.user.id ?? null))
      .catch((e) => console.warn("Couldn't read the session", e));
    return () => {
      live = false;
    };
  }, [pathname, setUserId]);

  useEffect(() => {
    if (!hydrated) return;
    // A signed-out visitor is known at once; a list with an owner waits until the session was read.
    const t = window.setTimeout(() => void useWishlist.getState().setOwner(userId), userId ? 0 : 3000);
    return () => window.clearTimeout(t);
  }, [hydrated, userId]);

  const onStore = (e: LiveEvent) => {
    if (e.event === "content") return refresh(4000);
    if (e.event !== "inventory") return;
    const id = String(e.payload.productId ?? "");
    const slug = products.find((p) => p.id === id)?.slug;
    const visible = slug && (pathname === `/product/${slug}` || document.querySelector(`main a[href="/product/${CSS.escape(slug)}"]`));
    if (visible || useCart.getState().items.some((i) => i.productId === id)) refresh(4000, 1500); // the stock cache is cleared just after the event
  };
  useRealtime("store", onStore, () => refresh(4000));

  const onMine = (e: LiveEvent) => {
    if (e.event === "order") {
      const label = STATUS_LABEL[e.payload.status as OrderStatus];
      if (label && e.payload.status !== "pending") toast(`Order ${String(e.payload.number)}`, { id: `order-${String(e.payload.id)}`, description: label });
    }
    if (pathname.startsWith("/account") || e.event === "account") refresh(200);
  };
  useRealtime(userId ? `user:${userId}` : null, onMine, () => pathname.startsWith("/account") && refresh(500));

  return null;
}

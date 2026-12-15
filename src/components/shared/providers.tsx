"use client";

import { MotionConfig } from "motion/react";
import { useEffect } from "react";
import { Toaster } from "sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useCart } from "@/stores/cart";
import { useAuth, useUI } from "@/stores/ui";
import { useRecentlyViewed, useWishlist } from "@/stores/wishlist";

function StoreHydrator() {
  const setHydrated = useUI((s) => s.setHydrated);
  useEffect(() => {
    Promise.all([
      useCart.persist.rehydrate(),
      useWishlist.persist.rehydrate(),
      useRecentlyViewed.persist.rehydrate(),
      useAuth.persist.rehydrate(),
    ]).finally(setHydrated);
  }, [setHydrated]);
  return null;
}

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <MotionConfig reducedMotion="user" transition={{ ease: [0.22, 1, 0.36, 1], duration: 0.7 }}>
      <TooltipProvider>
        <StoreHydrator />
        {children}
        <Toaster
          position="bottom-center"
          offset={24}
          toastOptions={{
            classNames: {
              toast: "!rounded-none !border-ink/10 !bg-ink !text-ivory !font-sans !shadow-2xl",
              description: "!text-ivory/70",
              actionButton: "!bg-ivory !text-ink !rounded-none",
            },
          }}
        />
      </TooltipProvider>
    </MotionConfig>
  );
}

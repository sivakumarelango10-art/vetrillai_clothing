import type { Metadata } from "next";
import { WishlistView } from "@/components/shared/wishlist-view";

export const metadata: Metadata = { title: "Wishlist", robots: { index: false } };

export default function AccountWishlistPage() {
  return (
    <div>
      <h2 className="mb-6 font-display text-3xl">Wishlist</h2>
      <WishlistView compact />
    </div>
  );
}

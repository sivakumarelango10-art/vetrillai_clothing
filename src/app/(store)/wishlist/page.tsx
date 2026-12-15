import type { Metadata } from "next";
import { WishlistView } from "@/components/shared/wishlist-view";

export const metadata: Metadata = { title: "Wishlist", robots: { index: false } };

export default function WishlistPage() {
  return (
    <div className="container-luxe pt-10 pb-24 lg:pt-14">
      <p className="eyebrow text-olive">Saved for later</p>
      <h1 className="display-lg mt-3 mb-10">Your wishlist</h1>
      <WishlistView />
    </div>
  );
}

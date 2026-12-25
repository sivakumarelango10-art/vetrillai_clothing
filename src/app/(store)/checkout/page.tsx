import type { Metadata } from "next";
import { Suspense } from "react";
import { CheckoutView } from "@/components/checkout/checkout-view";
import { myAddresses } from "@/server/account";
import { razorpayReady } from "@/server/razorpay";
import { requireUserPage } from "@/server/session";

export const metadata: Metadata = { title: "Checkout", robots: { index: false } };

async function Checkout() {
  const user = await requireUserPage("/checkout");
  return <CheckoutView user={user} addresses={await myAddresses(user.id)} onlinePayment={razorpayReady()} />;
}

export default function CheckoutPage() {
  return (
    <Suspense fallback={<div className="container-luxe py-24"><div className="skeleton-shimmer h-[60vh]" /></div>}>
      <Checkout />
    </Suspense>
  );
}

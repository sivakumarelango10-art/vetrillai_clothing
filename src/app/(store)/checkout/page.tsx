import type { Metadata } from "next";
import { Suspense } from "react";
import { CheckoutView } from "@/components/checkout/checkout-view";
import { myAddresses } from "@/server/account";
import { razorpayReady } from "@/server/razorpay";
import { requireUserPage } from "@/server/session";

export const metadata: Metadata = { title: "Checkout", robots: { index: false } };

type Props = { searchParams: Promise<{ step?: string | string[] }> };

async function Checkout({ searchParams }: Props) {
  const { step } = await searchParams;
  // After signing in, the customer continues at the step they were on.
  const user = await requireUserPage(typeof step === "string" ? `/checkout?step=${encodeURIComponent(step)}` : "/checkout");
  return <CheckoutView user={user} addresses={await myAddresses(user.id)} onlinePayment={razorpayReady()} />;
}

export default function CheckoutPage(props: Props) {
  return (
    <Suspense fallback={<div className="container-luxe py-24"><div className="skeleton-shimmer h-[60vh]" /></div>}>
      <Checkout {...props} />
    </Suspense>
  );
}

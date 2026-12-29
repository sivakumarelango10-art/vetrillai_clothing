"use client";

import { call } from "@/lib/call";
import { closePaymentAction, startPaymentAction, verifyPaymentAction } from "@/server/actions/shop";

/* Razorpay's own payment window. Card details are typed into Razorpay's page and never reach this site. */

interface RazorpayWindow {
  open: () => void;
  close: () => void;
  on: (event: "payment.failed", handler: (r: { error?: { description?: string } }) => void) => void;
}
declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => RazorpayWindow;
  }
}

let script: Promise<void> | null = null;
function load() {
  script ??= new Promise<void>((resolve, reject) => {
    if (window.Razorpay) return resolve();
    const el = document.createElement("script");
    el.src = "https://checkout.razorpay.com/v1/checkout.js";
    el.onload = () => resolve();
    el.onerror = () => {
      el.remove();
      script = null;
      reject(new Error("Razorpay's payment window couldn't be loaded. Check your connection and try again."));
    };
    document.head.append(el);
  });
  return script;
}

export type PaymentOutcome = { status: "paid" } | { status: "checking" } | { status: "closed"; message: string } | { status: "error"; message: string };

/** Opens payment for an order and returns once the server has checked the result. */
export async function payForOrder(orderId: string, store: { name: string }): Promise<PaymentOutcome> {
  try {
    const session = await call(startPaymentAction(orderId));
    if (!session.ok) return { status: "error", message: session.error };
    await load();
    const { key, orderId: order_id, amount, currency, number, prefill } = session.data;
    let failure = "";
    const response = await new Promise<{ razorpay_payment_id: string; razorpay_order_id: string; razorpay_signature: string } | null>((resolve) => {
      const rzp = new window.Razorpay!({
        key,
        order_id,
        amount,
        currency,
        name: store.name,
        description: `Order ${number}`,
        prefill,
        theme: { color: "#3b4426" },
        handler: resolve,
        modal: { ondismiss: () => resolve(null), confirm_close: true },
      });
      rzp.on("payment.failed", (r) => (failure = r.error?.description ?? ""));
      rzp.open();
    });
    if (!response) {
      // Only for the payment history: the order stays open and can be paid whether or not this arrives.
      void call(closePaymentAction(orderId));
      return { status: "closed", message: failure || "Payment wasn't completed. You haven't been charged." };
    }
    const checked = await call(verifyPaymentAction({ orderId: response.razorpay_order_id, paymentId: response.razorpay_payment_id, signature: response.razorpay_signature }));
    // The webhook settles a payment this check couldn't, so never tell someone who paid to pay again.
    if (!checked.ok) return { status: "error", message: checked.error };
    return { status: checked.data.confirmed ? "paid" : "checking" };
  } catch (e) {
    return { status: "error", message: e instanceof Error && e.message.startsWith("Razorpay") ? e.message : "We couldn't reach the store. Check your connection and try again." };
  }
}

import type { NoticeKind, Order, OrderStatus, PaymentAttempt, PaymentMethod, PaymentStatus, Refund, StockMovement } from "@/types";

export const STATUS_LABEL: Record<OrderStatus, string> = {
  pending: "Order placed",
  confirmed: "Confirmed",
  processing: "Processing",
  shipped: "Dispatched",
  delivered: "Delivered",
  cancelled: "Cancelled",
  returned: "Returned",
};

export const PAYMENT_LABEL: Record<PaymentStatus, string> = {
  pending: "Pending",
  paid: "Paid",
  failed: "Failed",
  refund_due: "Refund pending",
  refunded: "Refunded",
  void: "Cancelled",
};

export const METHOD_LABEL: Record<PaymentMethod, string> = { razorpay: "Razorpay (online)", cod: "Cash on delivery" };

/** Moves an administrator can make. The database enforces the same list. */
export const NEXT_STATUS: Record<OrderStatus, OrderStatus[]> = {
  pending: ["confirmed", "cancelled"],
  confirmed: ["processing", "cancelled"],
  processing: ["shipped", "cancelled"],
  shipped: ["delivered", "returned"],
  delivered: ["returned"],
  cancelled: [],
  returned: [],
};

/** An unpaid online order waits for its payment, a cash order for the team to confirm it. */
export const orderLabel = (o: { status: OrderStatus; paymentMethod: PaymentMethod }) => (o.status === "pending" && o.paymentMethod === "razorpay" ? "Awaiting payment" : STATUS_LABEL[o.status]);

/** The way of a normal order, first to last. */
export const ORDER_STEPS = ["pending", "confirmed", "processing", "shipped", "delivered"] as const satisfies OrderStatus[];

/** When each step was reached. Steps a cancelled or returned order never got to are missing. */
export function reachedSteps(o: Pick<Order, "timeline" | "date">): Map<OrderStatus, string> {
  const at = new Map<OrderStatus, string>([["pending", o.date]]);
  for (const t of o.timeline) if (!at.has(t.status)) at.set(t.status, t.date);
  return at;
}

export const ATTEMPT_LABEL: Record<PaymentAttempt["status"], string> = {
  started: "Payment window opened",
  cancelled: "Not completed",
  failed: "Failed",
  paid: "Paid",
  duplicate: "Paid a second time",
  mismatch: "Paid a different amount",
};

export const REFUND_LABEL: Record<Refund["status"], string> = { pending: "Refund on its way", processed: "Refunded", failed: "Refund failed" };

export const MOVEMENT_LABEL: Record<StockMovement["kind"], string> = {
  opening: "Starting stock",
  sale: "Sold",
  cancelled: "Order cancelled",
  expired: "Not paid in time",
  returned: "Returned",
  late_payment: "Paid late",
  adjusted: "Changed by hand",
  other: "Changed",
};

export const NOTICE: Record<NoticeKind, { title: string; text: string }> = {
  placed: { title: "Order placed", text: "We've received your order." },
  confirmed: { title: "Order confirmed", text: "Your order is confirmed and will be prepared next." },
  processing: { title: "Order in progress", text: "Your pieces are being prepared for dispatch." },
  dispatched: { title: "Order dispatched", text: "Your order is on its way to you." },
  delivered: { title: "Order delivered", text: "Your order has arrived. We hope you love it." },
  cancelled: { title: "Order cancelled", text: "This order was cancelled. Open it to see why." },
  returned: { title: "Order returned", text: "Your parcel came back to us." },
  payment_received: { title: "Payment received", text: "Thank you. Your payment is in." },
  payment_failed: { title: "Payment failed", text: "The payment didn't go through. You can try again from your order." },
  refund_started: { title: "Refund started", text: "Your refund is on its way. Banks can take a few working days." },
  refund_completed: { title: "Refund completed", text: "Your refund has been issued." },
};

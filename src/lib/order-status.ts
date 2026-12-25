import type { OrderStatus, PaymentMethod, PaymentStatus } from "@/types";

export const STATUS_LABEL: Record<OrderStatus, string> = {
  pending: "Awaiting payment",
  confirmed: "Confirmed",
  processing: "Being prepared",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
  returned: "Returned",
};

export const PAYMENT_LABEL: Record<PaymentStatus, string> = {
  pending: "Not paid yet",
  paid: "Paid",
  failed: "Payment failed",
  refund_due: "Refund due",
  refunded: "Refunded",
  void: "Not charged",
};

export const METHOD_LABEL: Record<PaymentMethod, string> = { razorpay: "Online payment", cod: "Cash on delivery" };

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

/** A cash order waits for the team to confirm it, not for a payment. */
export const orderLabel = (o: { status: OrderStatus; paymentMethod: PaymentMethod }) => (o.status === "pending" && o.paymentMethod === "cod" ? "Order received" : STATUS_LABEL[o.status]);

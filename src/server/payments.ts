import "server-only";
import { must, serverDb } from "./db";
import { checkoutSignatureValid, createRazorpayOrder, ensureCaptured, fetchPayment, MIN_RAZORPAY_AMOUNT_PAISE, publicKeyId, razorpayReady, toPaise } from "./razorpay";
import { UserError } from "./session";

export interface RazorpaySession {
  key: string;
  orderId: string;
  amount: number;
  currency: string;
  number: string;
  prefill: { name: string; email: string; contact: string };
}

/** Opens (or reopens) payment for the customer's own unpaid order. */
export async function startPayment(userId: string, orderId: string): Promise<RazorpaySession> {
  if (!razorpayReady()) throw new UserError("Online payment isn't available right now. Please choose cash on delivery.");
  const db = serverDb();
  const { data: o, error } = await db.from("orders").select("id, number, status, payment_method, total, currency, expires_at, customer_name, email, phone, payments(provider_order_id)").eq("id", orderId).eq("user_id", userId).maybeSingle();
  if (error) throw new Error(`start payment: ${error.message}`);
  if (!o || o.payment_method !== "razorpay") throw new UserError("We couldn't find that order.");
  if (o.status !== "pending") throw new UserError("This order no longer needs a payment.");
  if (o.expires_at && Date.parse(o.expires_at) <= Date.now()) throw new UserError("The time to pay for this order has run out. Please place it again.");
  const amount = toPaise(Number(o.total));
  if (!Number.isSafeInteger(amount) || amount < MIN_RAZORPAY_AMOUNT_PAISE) throw new UserError("Online payments require an order total of at least ₹1. Please choose cash on delivery or update your bag.");
  const saved = o.payments as unknown as { provider_order_id: string | null } | { provider_order_id: string | null }[] | null;
  let rzp = (Array.isArray(saved) ? saved[0] : saved)?.provider_order_id;
  if (!rzp) {
    const created = await createRazorpayOrder({ id: o.id, number: o.number, total: Number(o.total), currency: o.currency });
    rzp = must(await db.rpc("attach_provider_order", { p_order: o.id, p_provider_order_id: created.id }), "attach payment") as string;
  }
  const tried = await db.rpc("start_payment_attempt", { p_order: o.id });
  if (tried.error) throw new Error(`payment attempt: ${tried.error.message}`);
  return { key: publicKeyId(), orderId: rzp, amount, currency: o.currency, number: o.number, prefill: { name: o.customer_name, email: o.email, contact: `+91${o.phone}` } };
}

/**
 * Checks what Razorpay's window reported. The signature proves the message is Razorpay's, and the
 * payment is then read from Razorpay itself, so nothing the browser says is taken on trust.
 */
export async function verifyPayment(userId: string, input: { orderId: string; paymentId: string; signature: string }): Promise<{ outcome: string; id: string }> {
  if (!checkoutSignatureValid(input.orderId, input.paymentId, input.signature)) throw new UserError("We couldn't verify this payment. If you were charged, please contact us with your order number.");
  const db = serverDb();
  const { data: own, error } = await db.from("payments").select("order_id, orders!inner(user_id)").eq("provider_order_id", input.orderId).eq("orders.user_id", userId).maybeSingle();
  if (error) throw new Error(`verify payment: ${error.message}`);
  if (!own) throw new UserError("We couldn't find that order.");
  const payment = await ensureCaptured(await fetchPayment(input.paymentId));
  if (payment.order_id !== input.orderId || payment.status !== "captured") throw new UserError("Your payment isn't complete yet. Your order updates as soon as it is.");
  const outcome = must(
    await db.rpc("confirm_payment", { p_provider_order_id: input.orderId, p_provider_payment_id: payment.id, p_amount: payment.amount / 100, p_currency: payment.currency, p_method: payment.method ?? "" }),
    "confirm payment",
  ) as string;
  if (outcome === "amount_mismatch") throw new UserError("The amount paid doesn't match your order. Please contact us with your order number.");
  return { outcome, id: own.order_id };
}

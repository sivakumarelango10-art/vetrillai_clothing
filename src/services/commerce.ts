import { coupons } from "@/data/content";
import { demoAddresses, orders } from "@/data/admin";
import type { Coupon, Order } from "@/types";

/*
 * Commerce service — coupons, orders, newsletter and payments.
 * Everything here is a frontend mock. Each function documents the
 * backend endpoint that should replace it.
 */

const wait = (ms = 650) => new Promise((r) => setTimeout(r, ms));

/** Replace with: POST /api/coupons/validate (server-side validation). */
export async function validateCoupon(code: string, subtotal: number): Promise<{ ok: true; coupon: Coupon } | { ok: false; error: string }> {
  await wait(450);
  const coupon = coupons.find((c) => c.code.toLowerCase() === code.trim().toLowerCase());
  if (!coupon) return { ok: false, error: "That code isn't valid." };
  if (!coupon.active || new Date(coupon.expiresAt) < new Date()) return { ok: false, error: "This code has expired." };
  if (subtotal < coupon.minSubtotal) return { ok: false, error: `Add ₹${(coupon.minSubtotal - subtotal).toLocaleString("en-IN")} more to use this code.` };
  return { ok: true, coupon };
}

/** Replace with: supabase.from("orders").select(...).eq("customer_id", user.id) */
export async function getMyOrders(): Promise<Order[]> {
  return orders.slice(0, 5);
}

export async function getOrder(id: string): Promise<Order | undefined> {
  return orders.find((o) => o.id === id || o.number === id);
}

export async function getSavedAddresses() {
  return demoAddresses;
}

/** Replace with: POST /api/newsletter -> email provider (Klaviyo/Resend/etc). */
export async function subscribeNewsletter(email: string) {
  await wait();
  return { ok: true as const, email };
}

/** Replace with: POST /api/contact -> email/CRM. */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export async function sendContactMessage(_payload: { name: string; email: string; message: string }) {
  await wait(900);
  return { ok: true as const };
}

/*
 * Razorpay — NOT IMPLEMENTED IN THIS PHASE.
 * Next phase:
 *   1. POST /api/payments/razorpay/order   (server: creates order with RAZORPAY_KEY_SECRET)
 *   2. Client opens Razorpay Checkout with NEXT_PUBLIC_RAZORPAY_KEY_ID + order_id
 *   3. POST /api/payments/razorpay/verify  (server: HMAC signature verification)
 *   4. Razorpay webhook -> update order payment_status in Supabase
 * No keys or secrets are referenced on the client.
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export async function placeOrder(_payload: unknown): Promise<{ ok: false; reason: "payments_not_configured"; reference: string }> {
  await wait(1200);
  return { ok: false, reason: "payments_not_configured", reference: `VT${Math.floor(24200 + Math.random() * 700)}` };
}

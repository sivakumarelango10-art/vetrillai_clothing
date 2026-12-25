"use server";

import { getContent } from "./content";
import { couponHeldBack } from "./storefront-view";
import type { Coupon } from "@/types";

/*
 * Public (customer-facing) server actions. Coupon codes never ship to the
 * browser — they're checked here against the published CMS content.
 * Final validation must happen again when the order is created (backend phase).
 */
export async function validateCouponAction(code: string, subtotal: number): Promise<{ ok: true; coupon: Coupon } | { ok: false; error: string }> {
  const clean = String(code ?? "").trim().toUpperCase().slice(0, 24);
  if (!clean) return { ok: false, error: "Enter a code" };
  const amount = Number(subtotal);
  if (!Number.isFinite(amount) || amount < 0) return { ok: false, error: "Invalid basket total." };
  const content = await getContent();
  const coupon = content.marketing.coupons.find((c) => c.code === clean);
  if (!coupon || couponHeldBack(content.marketing.campaigns, clean, Date.now())) return { ok: false, error: "That code isn't valid." };
  if (!coupon.active || Date.parse(coupon.expiresAt) < Date.now()) return { ok: false, error: "This code has expired." };
  if (amount < coupon.minSubtotal) return { ok: false, error: `Add ₹${(coupon.minSubtotal - amount).toLocaleString("en-IN")} more to use this code.` };
  return { ok: true, coupon };
}

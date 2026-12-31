"use server";

import { updateTag } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { INSTAGRAM_TAG, INVENTORY_TAG, REVIEWS_TAG } from "@/cms/content";
import { HIDEABLE_SECTIONS, isStaff, type AdminSection } from "@/lib/admin-sections";
import { trackingSchema } from "@/lib/schemas";
import type { ActionResult, CurrentUser, OrderStatus, OrderSummary, Role, StaffOrder } from "@/types";
import { adminGate, needStoreDb } from "../admin-gate";
import { announceContent } from "../announce";
import { ORDER_STATUSES, orderFilter } from "../admin-reads";
import { must, serverDb } from "../db";
import { syncFollowers } from "../instagram";
import { logError } from "../log";
import { notifyOrder, notifyRestock, type OrderEmail } from "../notify";
import { listOrders, mustOrder } from "../orders";
import { razorpayStatus, refundPayment } from "../razorpay";
import { action } from "../result";
import { AuthError, UserError } from "../session";

/* Store operations: everything that changes something. Every action checks the administrator role in the database first. Reads are in ../admin-reads.ts. */

/** Actions that belong to one admin section. They stop for administrators while a developer has it hidden. */
const SECTION: Record<string, AdminSection> = {
  exportOrders: "orders",
  setOrderStatus: "orders",
  saveTracking: "orders",
  collectCash: "orders",
  refundOrder: "orders",
  moderateReview: "reviews",
  syncInstagram: "settings/store",
};

function admin<T>(name: string, run: (user: CurrentUser) => Promise<T>): Promise<ActionResult<T>> {
  return action(name, async () => {
    const user = await adminGate(SECTION[name]);
    needStoreDb();
    return run(user);
  });
}

const uuid = z.uuid("Unknown item");

/* ------------------------------ Section visibility ------------------------------ */

/** Developers only. The database checks the role again and tells every open admin panel. */
export async function setHiddenSectionsAction(sections: AdminSection[], hidden: boolean) {
  return admin("setHiddenSections", async (user) => {
    if (user.role !== "developer") throw new AuthError("Only a developer can do this.", 403);
    const v = z.object({ sections: z.array(z.enum(HIDEABLE_SECTIONS)).min(1), hidden: z.boolean() }).parse({ sections, hidden });
    const { error } = await serverDb().rpc("set_admin_sections", { p_sections: v.sections, p_hidden: v.hidden, p_actor: user.id });
    if (error) throw new Error(`admin sections: ${error.message}`);
  });
}

/* ------------------------------ Orders ------------------------------ */

/** All orders that match, for the CSV export (up to 5000). */
export async function exportOrdersAction(filter: Omit<z.input<typeof orderFilter>, "page">) {
  return admin<OrderSummary[]>("exportOrders", async () => {
    const f = orderFilter.omit({ page: true }).parse(filter);
    const rows: OrderSummary[] = [];
    for (let page = 1; page <= 5; page++) {
      const got = await listOrders({ ...f, page, pageSize: 1000 });
      rows.push(...got.rows);
      if (got.rows.length < 1000) break;
    }
    return rows;
  });
}

const EMAIL_FOR: Partial<Record<OrderStatus, OrderEmail>> = { confirmed: "confirmed", processing: "processing", shipped: "shipped", delivered: "delivered", cancelled: "cancelled", returned: "returned" };
const statusChange = z
  .object({
    id: uuid,
    from: z.enum(ORDER_STATUSES),
    to: z.enum(ORDER_STATUSES),
    note: z.string().trim().max(300, "Keep the message under 300 characters").default(""),
    restock: z.boolean().default(false),
    /** "The cash was handed over", with a delivery. */
    cash: z.boolean().default(false),
    tracking: trackingSchema.optional(),
  })
  .refine((v) => v.to !== "cancelled" || v.note, { path: ["note"], message: "Enter why you're cancelling. The customer sees this." });

export async function setOrderStatusAction(input: z.input<typeof statusChange>) {
  return admin<StaffOrder>("setOrderStatus", async (user) => {
    const v = statusChange.parse(input);
    const res = must(await serverDb().rpc("set_order_status", { p_order: v.id, p_from: v.from, p_to: v.to, p_note: v.note, p_restock: v.restock, p_actor: user.id, p_actor_label: user.email, p_cash: v.cash, p_tracking: v.tracking ?? null }), "order status") as string;
    if (res === "stale") throw new UserError("This order changed while you had it open. Close it and open it again.");
    if (res === "unpaid") throw new UserError("This order hasn't been paid yet. It is confirmed automatically once the payment arrives.");
    if (res === "not_found") throw new UserError("Order not found.");
    if (res !== "ok") throw new UserError("That status can't follow the current one.");
    if (v.to === "cancelled" || v.to === "returned") updateTag(INVENTORY_TAG);
    const mail = EMAIL_FOR[v.to];
    if (mail) after(() => notifyOrder(v.id, mail));
    return mustOrder(v.id);
  });
}

/** Courier, number and link, from packing on. Saving empty fields takes them away again. */
export async function saveTrackingAction(id: string, input: z.input<typeof trackingSchema>) {
  return admin<StaffOrder>("saveTracking", async (user) => {
    const oid = uuid.parse(id);
    const res = must(await serverDb().rpc("set_order_tracking", { p_order: oid, p_tracking: trackingSchema.parse(input), p_actor: user.id, p_actor_label: user.email }), "tracking") as string;
    if (res === "not_allowed") throw new UserError("Tracking can be added once the order is being processed.");
    if (res !== "ok") throw new UserError("Order not found.");
    return mustOrder(oid);
  });
}

/** Cash for a cash-on-delivery order has been handed over. */
export async function collectCashAction(id: string) {
  return admin<StaffOrder>("collectCash", async (user) => {
    const oid = uuid.parse(id);
    const done = must(await serverDb().rpc("mark_cod_paid", { p_order: oid, p_actor: user.id, p_actor_label: user.email }), "cash collected");
    if (!done) throw new UserError("This order isn't waiting for cash any more. Close it and open it again.");
    return mustOrder(oid);
  });
}

/** Refunds the full online payment through Razorpay, or records a cash refund that was paid by hand. */
export async function refundOrderAction(id: string) {
  return admin<{ order: StaffOrder; pending: boolean }>("refundOrder", async (user) => {
    const order = await mustOrder(uuid.parse(id));
    if (order.paymentStatus !== "refund_due") throw new UserError("No refund is due for this order.");
    const db = serverDb();
    let pending = false;
    if (order.paymentMethod === "cod") {
      const done = must(await db.rpc("mark_cod_refunded", { p_order: order.id, p_actor: user.id, p_actor_label: user.email }), "cash refund");
      if (!done) throw new UserError("This refund was already recorded.");
    } else {
      if (!razorpayStatus().ready) throw new UserError("Razorpay isn't configured on this server.");
      if (order.refunds.some((r) => r.status === "pending")) throw new UserError("A refund is already on its way. It's marked as done here once Razorpay confirms it.");
      const refund = await refundPayment(order.payment.providerId, order.total, order.refunds.filter((r) => r.status === "failed").length).catch((e) => {
        after(() => logError({ source: "payment", route: "refund", status: 502, code: "BAD_GATEWAY", error: e }));
        throw new UserError("Razorpay didn't accept the refund. Check the payment in your Razorpay dashboard.");
      });
      // Also reported by the webhook, in any order: the refund's number makes sure it counts once.
      must(await db.rpc("record_refund", { p_provider_payment_id: order.payment.providerId, p_provider_refund_id: refund.id, p_amount: order.total, p_status: refund.status, p_actor: user.id, p_actor_label: user.email }), "record refund");
      if (refund.status === "failed") throw new UserError("Razorpay couldn't make this refund. Check the payment in your Razorpay dashboard, then try again.");
      // Banks confirm some refunds later; then the webhook completes it.
      pending = refund.status !== "processed";
    }
    after(() => notifyOrder(order.id, pending ? "refund_started" : "refunded"));
    return { order: await mustOrder(order.id), pending };
  });
}

/* ------------------------------ Customers ------------------------------ */

export async function setCustomerStatusAction(id: string, status: "active" | "suspended") {
  return admin("setCustomerStatus", async (user) => {
    const cid = uuid.parse(id);
    const next = z.enum(["active", "suspended"]).parse(status);
    const db = serverDb();
    const { data: target, error } = await db.from("profiles").select("role").eq("id", cid).maybeSingle();
    if (error) throw new Error(`customer: ${error.message}`);
    if (!target) throw new UserError("Customer not found.");
    if (isStaff(target.role as Role)) throw new UserError("An administrator can't be suspended here.");
    // The database status blocks access at once; the ban also stops new sign-ins and session refreshes.
    const saved = await db.rpc("set_account_status", { p_user: cid, p_status: next, p_actor: user.id, p_actor_label: user.email });
    if (saved.error) throw new Error(`account status: ${saved.error.message}`);
    const ban = await db.auth.admin.updateUserById(cid, { ban_duration: next === "suspended" ? "876000h" : "none" });
    if (ban.error) throw new Error(`ban: ${ban.error.message}`);
  });
}

/* ------------------------------ Stock ------------------------------ */

/** `expected` is the number on screen, so an order placed a moment ago is never overwritten. */
export async function setStockAction(id: string, quantity: number, expected: number) {
  return admin<{ quantity: number; changed: boolean }>("setStock", async (user) => {
    const v = z.object({ id: z.string().min(1).max(200), quantity: z.number().int().min(0).max(100000), expected: z.number().int().min(0) }).parse({ id, quantity, expected });
    const { data, error } = await serverDb().rpc("set_inventory", { p_id: v.id, p_quantity: v.quantity, p_expected: v.expected, p_actor: user.id, p_actor_label: user.email });
    if (error) throw new Error(`stock: ${error.message}`);
    if (data === null) throw new UserError("Publish this product first; its stock can be changed after that.");
    // A different number back means someone bought (or changed) it meanwhile.
    if (data !== v.quantity) return { quantity: data as number, changed: false };
    updateTag(INVENTORY_TAG);
    if (v.expected === 0 && v.quantity > 0) after(() => notifyRestock(v.id.split(":")[0]));
    return { quantity: v.quantity, changed: true };
  });
}

/* ------------------------------ Reviews ------------------------------ */

export async function moderateReviewAction(id: string, status: "approved" | "rejected") {
  return admin("moderateReview", async (user) => {
    const rid = uuid.parse(id);
    const next = z.enum(["approved", "rejected"]).parse(status);
    const db = serverDb();
    const rows = must(await db.from("product_reviews").update({ status: next }).eq("id", rid).select("product_id, title"), "moderate review");
    if (!rows.length) throw new UserError("That review no longer exists.");
    must(await db.from("audit_logs").insert({ actor_id: user.id, actor: user.email, action: `review.${next}`, resource_type: "review", resource_id: rid, detail: rows[0].title }).select("id"), "audit review");
    updateTag(REVIEWS_TAG);
    // Open product pages show (or drop) the review at once.
    after(announceContent);
  });
}

/* ------------------------------ Instagram ------------------------------ */

const SKIPPED = {
  running: "A sync is already running. Look again in a moment.",
  too_soon: "The count was read less than a minute ago. Try again in a moment.",
  rate_limited: "Instagram asked for a pause after too many requests. Syncing goes on within the hour.",
  not_ready: "Apply supabase/migrations/0009_instagram.sql to the database first.",
};

/** Reads the follower count now instead of waiting for the schedule. */
export async function syncInstagramAction() {
  return admin<{ followers: number }>("syncInstagram", async (user) => {
    const result = await syncFollowers(60);
    if (result.state === "skipped") throw new UserError(SKIPPED[result.reason]);
    if (result.state === "failed") throw new UserError(result.message);
    must(await serverDb().from("audit_logs").insert({ actor_id: user.id, actor: user.email, action: "instagram.sync", detail: `${result.followers} followers` }).select("id"), "audit instagram");
    updateTag(INSTAGRAM_TAG);
    if (result.changed) after(announceContent);
    return { followers: result.followers };
  });
}

/* ------------------------------ Newsletter ------------------------------ */

export async function exportSubscribersAction() {
  return admin<{ email: string; date: string }[]>("exportSubscribers", async (user) => {
    const db = serverDb();
    const rows: { email: string; created_at: string }[] = [];
    for (let from = 0; ; from += 1000) {
      const got = must(await db.from("newsletter_subscribers").select("email, created_at").order("created_at").order("email").range(from, from + 999), "subscribers");
      rows.push(...got);
      if (got.length < 1000) break;
    }
    must(await db.from("audit_logs").insert({ actor_id: user.id, actor: user.email, action: "newsletter.export", detail: `${rows.length} addresses` }).select("id"), "audit export");
    return rows.map((r) => ({ email: r.email, date: r.created_at }));
  });
}

"use server";

import { updateTag } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { INVENTORY_TAG, REVIEWS_TAG } from "@/cms/content";
import { HIDEABLE_SECTIONS, isStaff, type AdminSection } from "@/lib/admin-sections";
import type { ActionResult, CurrentUser, CustomerRow, Order, OrderStatus, OrderSummary, PaymentStatus, Role } from "@/types";
import { dbConfigured, must, serverDb } from "../db";
import { readStock } from "../live-data";
import { logError, type LogSource } from "../log";
import { emailReady, notifyOrder, notifyRestock, type OrderEmail } from "../notify";
import { listOrders, orderForStaff } from "../orders";
import { rateLimit } from "../rate-limit";
import { razorpayStatus, refundPayment } from "../razorpay";
import { action } from "../result";
import { readHiddenSections, requireAdmin, requireDeveloper, UserError } from "../session";

/* Store operations. Every action checks the administrator role in the database first. */

/** Actions that belong to one admin section. They stop for administrators while a developer has it hidden. */
const SECTION: Record<string, AdminSection> = {
  orders: "orders",
  exportOrders: "orders",
  order: "orders",
  setOrderStatus: "orders",
  refundOrder: "orders",
  reviews: "reviews",
  moderateReview: "reviews",
  inbox: "messages",
  handleMessage: "messages",
  exportSubscribers: "messages",
  errorLog: "settings/errors",
  integrations: "settings/payments",
};

function admin<T>(name: string, run: (user: CurrentUser) => Promise<T>): Promise<ActionResult<T>> {
  return action(name, async () => {
    const user = await requireAdmin(SECTION[name]);
    if (!dbConfigured()) throw new UserError("Set SUPABASE_SECRET_KEY on this server to use orders, customers and stock.");
    await rateLimit("admin", user.id);
    return run(user);
  });
}

const uuid = z.uuid("Unknown item");
const search = z.string().max(100).default("");
const PAGE = 20;

/* ------------------------------ Section visibility ------------------------------ */

export async function hiddenSectionsAction() {
  return admin<AdminSection[]>("hiddenSections", readHiddenSections);
}

/** Developers only. The database checks the role again and tells every open admin panel. */
export async function setHiddenSectionsAction(sections: AdminSection[], hidden: boolean) {
  return admin("setHiddenSections", async () => {
    const user = await requireDeveloper();
    const v = z.object({ sections: z.array(z.enum(HIDEABLE_SECTIONS)).min(1), hidden: z.boolean() }).parse({ sections, hidden });
    const { error } = await serverDb().rpc("set_admin_sections", { p_sections: v.sections, p_hidden: v.hidden, p_actor: user.id });
    if (error) throw new Error(`admin sections: ${error.message}`);
  });
}

/* ------------------------------ Dashboard ------------------------------ */

export interface DashboardData {
  revenue: number;
  paidOrders: number;
  orders: number;
  pending: number;
  toShip: number;
  refundsDue: number;
  customers: number;
  products: number;
  pendingReviews: number;
  newMessages: number;
  recent: { id: string; number: string; customerName: string; status: OrderStatus; paymentStatus: PaymentStatus; total: number; createdAt: string }[];
  months: { month: string; revenue: number; orders: number }[];
  topProducts: { productId: string; name: string; quantity: number; revenue: number }[];
}

export async function dashboardAction() {
  return admin("dashboard", async () => must(await serverDb().rpc("admin_dashboard"), "dashboard") as DashboardData);
}

/* ------------------------------ Orders ------------------------------ */

const STATUSES = ["pending", "confirmed", "processing", "shipped", "delivered", "cancelled", "returned"] as const;
const PAYMENTS = ["pending", "paid", "failed", "refund_due", "refunded", "void"] as const;
const orderFilter = z.object({ search, status: z.enum(["all", ...STATUSES]), payment: z.enum(["all", ...PAYMENTS]), page: z.number().int().min(1).max(100000) });

export async function ordersAction(filter: z.input<typeof orderFilter>) {
  return admin<{ rows: OrderSummary[]; total: number; pageSize: number }>("orders", async () => ({ ...(await listOrders({ ...orderFilter.parse(filter), pageSize: PAGE })), pageSize: PAGE }));
}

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

async function mustOrder(id: string): Promise<Order> {
  const order = await orderForStaff(id);
  if (!order) throw new UserError("Order not found.");
  return order;
}

export async function orderAction(id: string) {
  return admin<Order>("order", async () => mustOrder(uuid.parse(id)));
}

const EMAIL_FOR: Partial<Record<OrderStatus, OrderEmail>> = { processing: "processing", shipped: "shipped", delivered: "delivered", cancelled: "cancelled", returned: "returned" };
const statusChange = z.object({ id: uuid, from: z.enum(STATUSES), to: z.enum(STATUSES), note: z.string().trim().max(300).default(""), restock: z.boolean().default(false) });

export async function setOrderStatusAction(input: z.input<typeof statusChange>) {
  return admin<Order>("setOrderStatus", async (user) => {
    const v = statusChange.parse(input);
    const res = must(await serverDb().rpc("set_order_status", { p_order: v.id, p_from: v.from, p_to: v.to, p_note: v.note, p_restock: v.restock, p_actor: user.id, p_actor_label: user.email }), "order status") as string;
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

/** Refunds the full online payment through Razorpay, or records a cash refund that was paid by hand. */
export async function refundOrderAction(id: string) {
  return admin<{ order: Order; pending: boolean }>("refundOrder", async (user) => {
    const order = await mustOrder(uuid.parse(id));
    if (order.paymentStatus !== "refund_due") throw new UserError("No refund is due for this order.");
    const db = serverDb();
    let pending = false;
    if (order.paymentMethod === "cod") {
      must(await db.rpc("mark_cod_refunded", { p_order: order.id, p_actor: user.id, p_actor_label: user.email }), "cash refund");
    } else {
      if (!razorpayStatus().ready) throw new UserError("Razorpay isn't configured on this server.");
      const refund = await refundPayment(order.payment.providerId, order.total).catch((e) => {
        after(() => logError({ source: "payment", route: "refund", status: 502, code: "BAD_GATEWAY", error: e }));
        throw new UserError("Razorpay didn't accept the refund. Check the payment in your Razorpay dashboard.");
      });
      must(await db.from("audit_logs").insert({ actor_id: user.id, actor: user.email, action: "order.refund", resource_type: "order", resource_id: order.id, detail: `${order.number}: ${refund.id} ${refund.status}` }).select("id"), "audit refund");
      // Banks confirm some refunds later; then the webhook completes it.
      pending = refund.status !== "processed";
      if (!pending) must(await db.rpc("process_payment_event", { p_event_id: `refund:${refund.id}`, p_type: "refund.processed", p_provider_order_id: "", p_provider_payment_id: order.payment.providerId, p_amount: order.total, p_currency: "INR", p_method: "", p_reason: "" }), "record refund");
    }
    if (!pending) after(() => notifyOrder(order.id, "refunded"));
    return { order: await mustOrder(order.id), pending };
  });
}

/* ------------------------------ Customers ------------------------------ */

const customerFilter = z.object({ search, status: z.enum(["all", "active", "suspended"]), sort: z.enum(["newest", "spent", "orders", "name"]), page: z.number().int().min(1).max(100000) });

export async function customersAction(filter: z.input<typeof customerFilter>) {
  return admin<{ rows: CustomerRow[]; total: number; pageSize: number }>("customers", async () => {
    const f = customerFilter.parse(filter);
    const data = must(await serverDb().rpc("admin_customers", { p_search: f.search.trim(), p_status: f.status, p_sort: f.sort, p_limit: PAGE, p_offset: (f.page - 1) * PAGE }), "customers") as { total: number; rows: CustomerRow[] };
    return { ...data, pageSize: PAGE };
  });
}

export interface CustomerDetail {
  orders: OrderSummary[];
  cities: string[];
  activity: { at: string; text: string }[];
}

export async function customerAction(id: string) {
  return admin<CustomerDetail>("customer", async () => {
    const cid = uuid.parse(id);
    const db = serverDb();
    const [orders, addresses, reviews, messages, audit] = await Promise.all([
      listOrders({ search: "", status: "all", payment: "all", page: 1, pageSize: 20, customerId: cid }),
      db.from("user_addresses").select("city, state").eq("user_id", cid).limit(20),
      db.from("product_reviews").select("created_at, title, rating").eq("user_id", cid).order("created_at", { ascending: false }).limit(10),
      db.from("contact_messages").select("created_at, topic").eq("user_id", cid).order("created_at", { ascending: false }).limit(10),
      db.from("audit_logs").select("created_at, action, detail").eq("resource_type", "user").eq("resource_id", cid).order("id", { ascending: false }).limit(10),
    ]);
    const activity = [
      ...orders.rows.map((o) => ({ at: o.date, text: `Placed order ${o.number}` })),
      ...must(reviews, "customer reviews").map((r) => ({ at: r.created_at as string, text: `Reviewed a product: “${r.title}” (${r.rating}/5)` })),
      ...must(messages, "customer messages").map((m) => ({ at: m.created_at as string, text: `Sent a message: ${m.topic || "no topic"}` })),
      ...must(audit, "customer audit").map((a) => ({ at: a.created_at as string, text: `${a.action.replace(/[._]/g, " ")}${a.detail ? `: ${a.detail}` : ""}` })),
    ].sort((a, b) => b.at.localeCompare(a.at));
    return { orders: orders.rows, cities: [...new Set(must(addresses, "customer addresses").map((a) => `${a.city}, ${a.state}`))], activity: activity.slice(0, 15) };
  });
}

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

export async function stockAction() {
  return admin<Record<string, number>>("stock", readStock);
}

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

export interface AdminReview {
  id: string;
  productId: string;
  author: string;
  rating: number;
  title: string;
  body: string;
  verified: boolean;
  status: "pending" | "approved" | "rejected";
  date: string;
}

export async function reviewsAction(status: "pending" | "approved" | "rejected", page: number) {
  return admin<{ rows: AdminReview[]; total: number; pageSize: number }>("reviews", async () => {
    const s = z.enum(["pending", "approved", "rejected"]).parse(status);
    const n = z.number().int().min(1).max(100000).parse(page);
    const { data, count, error } = await serverDb().from("product_reviews").select("id, product_id, author_name, rating, title, body, verified, status, created_at", { count: "exact" }).eq("status", s).order("created_at", { ascending: false }).range((n - 1) * PAGE, n * PAGE - 1);
    if (error && error.code !== "PGRST103") throw new Error(`reviews: ${error.message}`);
    return { rows: (data ?? []).map((r) => ({ id: r.id, productId: r.product_id, author: r.author_name, rating: r.rating, title: r.title, body: r.body, verified: r.verified, status: r.status, date: r.created_at })), total: count ?? 0, pageSize: PAGE };
  });
}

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
    after(async () => {
      const { error } = await db.rpc("announce_content");
      if (error) await logError({ source: "action", route: "announce_content", status: 502, code: "BAD_GATEWAY", error: error.message });
    });
  });
}

/* ------------------------------ Inbox ------------------------------ */

export interface InboxData {
  messages: { id: string; name: string; email: string; phone: string; topic: string; orderNumber: string; message: string; status: "new" | "handled"; date: string }[];
  total: number;
  pageSize: number;
  subscribers: number;
  waiting: { productId: string; count: number }[];
}

export async function inboxAction(status: "new" | "handled", page: number) {
  return admin<InboxData>("inbox", async () => {
    const s = z.enum(["new", "handled"]).parse(status);
    const n = z.number().int().min(1).max(100000).parse(page);
    const db = serverDb();
    const [list, subs, restock] = await Promise.all([
      db.from("contact_messages").select("id, name, email, phone, topic, order_number, message, status, created_at", { count: "exact" }).eq("status", s).order("created_at", { ascending: false }).range((n - 1) * PAGE, n * PAGE - 1),
      db.from("newsletter_subscribers").select("email", { count: "exact", head: true }),
      // Counted by the database, one row per product that somebody is waiting for.
      db.from("products").select("id, restock_requests!inner(count)"),
    ]);
    if (list.error && list.error.code !== "PGRST103") throw new Error(`messages: ${list.error.message}`);
    if (subs.error) throw new Error(`subscribers: ${subs.error.message}`);
    const waiting = must(restock, "restock requests").map((p) => ({ productId: p.id as string, count: p.restock_requests[0]?.count ?? 0 }));
    return {
      messages: (list.data ?? []).map((m) => ({ id: m.id, name: m.name, email: m.email, phone: m.phone, topic: m.topic, orderNumber: m.order_number, message: m.message, status: m.status, date: m.created_at })),
      total: list.count ?? 0,
      pageSize: PAGE,
      subscribers: subs.count ?? 0,
      waiting: waiting.sort((a, b) => b.count - a.count),
    };
  });
}

export async function handleMessageAction(id: string, handled: boolean) {
  return admin("handleMessage", async () => {
    must(await serverDb().from("contact_messages").update({ status: z.boolean().parse(handled) ? "handled" : "new" }).eq("id", uuid.parse(id)).select("id"), "message");
  });
}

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

/* ------------------------------ Error log ------------------------------ */

export interface LoggedError {
  id: number;
  source: LogSource;
  status: number;
  code: string;
  route: string;
  message: string;
  reference: string;
  hits: number;
  firstSeen: string;
  lastSeen: string;
}

const errorFilter = z.object({ kind: z.enum(["all", "failures", "access"]), search, page: z.number().int().min(1).max(1000) });

/** `ready` is false until migration 0003 has been applied to the database. */
export async function errorLogAction(filter: z.input<typeof errorFilter>) {
  return admin<{ ready: boolean; rows: LoggedError[]; total: number; pageSize: number }>("errorLog", async () => {
    const f = errorFilter.parse(filter);
    let q = serverDb().from("error_log").select("id, source, status, code, route, message, request_id, hits, first_seen, last_seen", { count: "exact" });
    if (f.kind === "failures") q = q.gte("status", 500);
    if (f.kind === "access") q = q.in("status", [401, 403, 429]);
    // Only what a reference, route or code can hold, so the search can't change the query.
    const term = f.search.replace(/[^\w/ -]/g, "").trim();
    if (term) q = q.or(`request_id.ilike.%${term}%,route.ilike.%${term}%,code.ilike.%${term}%`);
    const { data, count, error } = await q.order("last_seen", { ascending: false }).range((f.page - 1) * PAGE, f.page * PAGE - 1);
    if (error?.code === "PGRST205" || error?.code === "42P01") return { ready: false, rows: [], total: 0, pageSize: PAGE };
    if (error && error.code !== "PGRST103") throw new Error(`error log: ${error.message}`);
    return { ready: true, total: count ?? 0, pageSize: PAGE, rows: (data ?? []).map((r) => ({ id: r.id, source: r.source, status: r.status, code: r.code, route: r.route, message: r.message, reference: r.request_id, hits: r.hits, firstSeen: r.first_seen, lastSeen: r.last_seen })) };
  });
}

/* ------------------------------ Integrations ------------------------------ */

export interface IntegrationStatus {
  razorpay: { ready: boolean; webhook: boolean; live: boolean };
  email: boolean;
  lastWebhook: string | null;
}

/** Says what is configured, never the values. */
export async function integrationsAction() {
  return admin<IntegrationStatus>("integrations", async () => {
    const { data, error } = await serverDb().from("payment_events").select("received_at").not("event_id", "like", "refund:%").order("id", { ascending: false }).limit(1);
    if (error) throw new Error(`webhooks: ${error.message}`);
    return { razorpay: razorpayStatus(), email: emailReady(), lastWebhook: data[0]?.received_at ?? null };
  });
}

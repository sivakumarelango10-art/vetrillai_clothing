import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/utils/supabase/server";
import { fromStoreTime } from "@/lib/format";
import type { AddressFields, Order, OrderLine, OrderNotice, OrderSummary, PaymentAttempt, Refund, StaffOrder, StockMovement } from "@/types";
import { must, serverDb } from "./db";
import { UserError } from "./session";

type Row = Record<string, never> & Record<string, unknown>;

const SUMMARY = "id, number, user_id, customer_name, email, created_at, status, payment_status, payment_method, total";
const ITEMS = "order_items(product_id, slug, name, sku, image, size, color, quantity, unit_price)";
const DETAIL = `${SUMMARY}, phone, delivery, subtotal, discount, shipping, fees, coupon_code, expires_at, cancel_reason, cancel_note, courier, tracking_number, tracking_url, shipping_address, ${ITEMS}`;
/** What customers may read about their own payments; the database refuses them everything else. */
const MINE = "order_status_history(id, status, note, created_at), payments(method, refunded_amount, captured_at), payment_attempts(id, status, amount, method, reason, created_at), refunds(id, status, amount, created_at, processed_at, provider_refund_id)";
const STAFF = "order_status_history(id, status, note, created_at, actor_id), payments(method, refunded_amount, captured_at, failure_reason, provider_payment_id, provider_order_id), payment_attempts(id, status, amount, method, reason, created_at, provider_payment_id), refunds(id, status, amount, created_at, processed_at, provider_refund_id)";

const line = (i: Row): OrderLine => ({ productId: String(i.product_id), slug: String(i.slug), name: String(i.name), sku: String(i.sku), image: String(i.image), size: String(i.size), color: String(i.color), quantity: Number(i.quantity), price: Number(i.unit_price) });

export const toSummary = (r: Row): OrderSummary => ({
  id: String(r.id),
  number: String(r.number),
  customerId: (r.user_id as string | null) ?? null,
  customerName: String(r.customer_name),
  customerEmail: String(r.email),
  date: String(r.created_at),
  status: r.status as OrderSummary["status"],
  paymentStatus: r.payment_status as OrderSummary["paymentStatus"],
  paymentMethod: r.payment_method as OrderSummary["paymentMethod"],
  total: Number(r.total),
});

const byId = (rows: unknown) => [...((rows ?? []) as Row[])].sort((a, b) => Number(a.id) - Number(b.id));
const toAttempt = (a: Row): PaymentAttempt => ({ status: a.status as PaymentAttempt["status"], amount: Number(a.amount), method: String(a.method), reason: String(a.reason), date: String(a.created_at), reference: String(a.provider_payment_id ?? "") });
const toRefund = (x: Row): Refund => ({ status: x.status as Refund["status"], amount: Number(x.amount), date: String(x.created_at), processedAt: String(x.processed_at ?? ""), reference: String(x.provider_refund_id ?? "") });

function toOrder(r: Row): Order {
  const pay = (Array.isArray(r.payments) ? r.payments[0] : r.payments) as Row | undefined;
  return {
    ...toSummary(r),
    customerPhone: String(r.phone),
    delivery: r.delivery as Order["delivery"],
    items: ((r.order_items ?? []) as Row[]).map(line),
    subtotal: Number(r.subtotal),
    discount: Number(r.discount),
    shipping: Number(r.shipping),
    fees: Number(r.fees),
    couponCode: (r.coupon_code as string | null) ?? "",
    expiresAt: (r.expires_at as string | null) ?? "",
    address: r.shipping_address as AddressFields,
    timeline: byId(r.order_status_history).map((h) => ({ status: h.status as Order["status"], date: String(h.created_at), note: String(h.note) })),
    cancelReason: r.cancel_reason as Order["cancelReason"],
    cancelNote: String(r.cancel_note),
    tracking: { courier: String(r.courier), number: String(r.tracking_number), url: String(r.tracking_url) },
    attempts: byId(r.payment_attempts).map(toAttempt),
    refunds: byId(r.refunds).map(toRefund),
    payment: {
      method: String(pay?.method ?? ""),
      refunded: Number(pay?.refunded_amount ?? 0),
      paidAt: String(pay?.captured_at ?? ""),
      failureReason: String(pay?.failure_reason ?? ""),
      providerId: String(pay?.provider_payment_id ?? ""),
      providerOrderId: String(pay?.provider_order_id ?? ""),
    },
  };
}

const isId = (id: string) => /^[0-9a-f-]{36}$/i.test(id);

/** The signed-in customer's own orders. Row level security limits this to them as well. */
export async function myOrders(userId: string, limit = 50): Promise<(OrderSummary & { items: OrderLine[] })[]> {
  const db = (await createClient()) as SupabaseClient;
  const rows = must(await db.from("orders").select(`${SUMMARY}, ${ITEMS}`).eq("user_id", userId).order("created_at", { ascending: false }).limit(limit), "my orders") as unknown as Row[];
  return rows.map((r) => ({ ...toSummary(r), items: ((r.order_items ?? []) as Row[]).map(line) }));
}

export async function myOrder(userId: string, id: string): Promise<Order | null> {
  if (!isId(id)) return null;
  const db = (await createClient()) as SupabaseClient;
  const { data, error } = await db.from("orders").select(`${DETAIL}, ${MINE}`).eq("id", id).eq("user_id", userId).maybeSingle();
  if (error) throw new Error(`my order: ${error.message}`);
  return data ? toOrder(data as unknown as Row) : null;
}

async function anyOrder(id: string): Promise<Row | null> {
  if (!isId(id)) return null;
  const { data, error } = await serverDb().from("orders").select(`${DETAIL}, ${STAFF}`).eq("id", id).maybeSingle();
  if (error) throw new Error(`order: ${error.message}`);
  return data as unknown as Row | null;
}

/** Any order, with its payment references. Only for server code that has checked for an administrator, and for emails. */
export async function orderForStaff(id: string): Promise<Order | null> {
  const row = await anyOrder(id);
  return row && toOrder(row);
}

const MOVEMENT = "id, option, previous, quantity, change, kind, order_id, actor, created_at, orders(number)";
const toMovement = (m: Row): StockMovement => ({
  id: Number(m.id),
  option: String(m.option),
  previous: Number(m.previous),
  quantity: Number(m.quantity),
  change: Number(m.change),
  kind: m.kind as StockMovement["kind"],
  orderId: String(m.order_id ?? ""),
  orderNumber: String((m.orders as { number: string } | null)?.number ?? ""),
  actor: String(m.actor),
  date: String(m.created_at),
});

/** Everything the admin panel shows about an order. The caller must have checked for an administrator. */
export async function mustOrder(id: string): Promise<StaffOrder> {
  const [row, moved] = await Promise.all([anyOrder(id), isId(id) ? serverDb().from("stock_movements").select(MOVEMENT).eq("order_id", id).order("id") : null]);
  if (!row || !moved) throw new UserError("Order not found.");
  const order = toOrder(row);
  const history = byId(row.order_status_history);
  const people = [...new Set(history.map((h) => h.actor_id as string | null).filter((a) => a !== null))];
  const names = new Map(people.length ? must(await serverDb().from("profiles").select("id, email").in("id", people), "order history").map((p) => [p.id as string, p.email as string]) : []);
  const by = (actor: string | null) => (!actor ? "System" : actor === order.customerId ? "Customer" : (names.get(actor) ?? "Former account"));
  return { ...order, timeline: order.timeline.map((t, i) => ({ ...t, by: by(history[i].actor_id as string | null) })), stock: (must(moved, "order stock") as unknown as Row[]).map(toMovement) };
}

/** What happened to a product's stock, newest first. The caller must have checked for an administrator. */
export async function stockHistory(productId: string, page: number, pageSize: number): Promise<{ rows: StockMovement[]; total: number }> {
  const { data, count, error } = await serverDb().from("stock_movements").select(MOVEMENT, { count: "exact" }).eq("product_id", productId).order("id", { ascending: false }).range((page - 1) * pageSize, page * pageSize - 1);
  if (error && error.code !== "PGRST103") throw new Error(`stock history: ${error.message}`);
  return { rows: ((data ?? []) as unknown as Row[]).map(toMovement), total: count ?? 0 };
}

/** Messages in the customer's account. Row level security limits this to their own. */
export async function myNotices(userId: string): Promise<OrderNotice[]> {
  const db = (await createClient()) as SupabaseClient;
  const rows = must(await db.from("customer_notifications").select("id, kind, order_id, created_at, read_at, orders(number)").eq("user_id", userId).order("created_at", { ascending: false }).order("id", { ascending: false }).limit(50), "my notifications") as unknown as Row[];
  return rows.map((n) => ({ id: Number(n.id), kind: n.kind as OrderNotice["kind"], orderId: String(n.order_id), orderNumber: String((n.orders as { number: string } | null)?.number ?? ""), date: String(n.created_at), read: n.read_at !== null }));
}

export async function unreadNotices(userId: string): Promise<number> {
  const db = (await createClient()) as SupabaseClient;
  const { count, error } = await db.from("customer_notifications").select("id", { count: "exact", head: true }).eq("user_id", userId).is("read_at", null);
  if (error) throw new Error(`unread notifications: ${error.message}`);
  return count ?? 0;
}

export async function listOrders(f: { search: string; status: string; payment: string; method?: string; from?: string; to?: string; page: number; pageSize: number; customerId?: string }): Promise<{ rows: OrderSummary[]; total: number }> {
  let q = serverDb().from("orders").select(SUMMARY, { count: "exact" });
  if (f.status !== "all") q = q.eq("status", f.status);
  if (f.payment === "unpaid") q = q.in("payment_status", ["pending", "failed"]);
  else if (f.payment !== "all") q = q.eq("payment_status", f.payment);
  if (f.method && f.method !== "all") q = q.eq("payment_method", f.method);
  // Whole days on the store's clock, both ends included.
  if (f.from) q = q.gte("created_at", fromStoreTime(`${f.from}T00:00`));
  if (f.to) q = q.lt("created_at", new Date(Date.parse(fromStoreTime(`${f.to}T00:00`)) + 86400_000).toISOString());
  if (f.customerId) q = q.eq("user_id", f.customerId);
  // Only letters, digits and the characters emails use: commas and brackets have a meaning in the filter.
  const term = f.search.replace(/[^\p{L}\p{N}@.+\- ]/gu, "").trim().slice(0, 80);
  if (term) q = q.or(["number", "customer_name", "email", "phone"].map((c) => `${c}.ilike."%${term}%"`).join(","));
  const { data, count, error } = await q.order("created_at", { ascending: false }).range((f.page - 1) * f.pageSize, f.page * f.pageSize - 1);
  // Asking for a page past the end isn't a failure.
  if (error && error.code !== "PGRST103") throw new Error(`orders: ${error.message}`);
  return { rows: ((data ?? []) as unknown as Row[]).map(toSummary), total: count ?? 0 };
}

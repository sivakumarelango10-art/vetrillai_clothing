import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/utils/supabase/server";
import type { AddressFields, Order, OrderLine, OrderSummary } from "@/types";
import { must, serverDb } from "./db";
import { UserError } from "./session";

type Row = Record<string, never> & Record<string, unknown>;

const SUMMARY = "id, number, user_id, customer_name, email, created_at, status, payment_status, payment_method, total";
const ITEMS = "order_items(product_id, slug, name, sku, image, size, color, quantity, unit_price)";
const DETAIL = `${SUMMARY}, phone, delivery, subtotal, discount, shipping, fees, coupon_code, expires_at, shipping_address, ${ITEMS}, order_status_history(id, status, note, created_at)`;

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

function toOrder(r: Row, providerId = ""): Order {
  const pay = (Array.isArray(r.payments) ? r.payments[0] : r.payments) as Row | undefined;
  const history = (r.order_status_history ?? []) as { id: number; status: Order["status"]; note: string; created_at: string }[];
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
    timeline: [...history].sort((a, b) => a.id - b.id).map((h) => ({ status: h.status, date: h.created_at, note: h.note })),
    payment: { method: String(pay?.method ?? ""), refunded: Number(pay?.refunded_amount ?? 0), failureReason: String(pay?.failure_reason ?? ""), providerId },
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
  const { data, error } = await db.from("orders").select(`${DETAIL}, payments(method, refunded_amount)`).eq("id", id).eq("user_id", userId).maybeSingle();
  if (error) throw new Error(`my order: ${error.message}`);
  return data ? toOrder(data as unknown as Row) : null;
}

/** Any order, with its payment reference. Only for server code that has checked for an administrator, and for emails. */
export async function orderForStaff(id: string): Promise<Order | null> {
  if (!isId(id)) return null;
  const { data, error } = await serverDb().from("orders").select(`${DETAIL}, payments(method, refunded_amount, failure_reason, provider_payment_id)`).eq("id", id).maybeSingle();
  if (error) throw new Error(`order: ${error.message}`);
  if (!data) return null;
  const pay = (data as unknown as { payments: { provider_payment_id: string | null } | { provider_payment_id: string | null }[] }).payments;
  return toOrder(data as unknown as Row, (Array.isArray(pay) ? pay[0] : pay)?.provider_payment_id ?? "");
}

export async function mustOrder(id: string): Promise<Order> {
  const order = await orderForStaff(id);
  if (!order) throw new UserError("Order not found.");
  return order;
}

export async function listOrders(f: { search: string; status: string; payment: string; page: number; pageSize: number; customerId?: string }): Promise<{ rows: OrderSummary[]; total: number }> {
  let q = serverDb().from("orders").select(SUMMARY, { count: "exact" });
  if (f.status !== "all") q = q.eq("status", f.status);
  if (f.payment !== "all") q = q.eq("payment_status", f.payment);
  if (f.customerId) q = q.eq("user_id", f.customerId);
  // Only letters, digits and the characters emails use: commas and brackets have a meaning in the filter.
  const term = f.search.replace(/[^\p{L}\p{N}@.+\- ]/gu, "").trim().slice(0, 80);
  if (term) q = q.or(["number", "customer_name", "email", "phone"].map((c) => `${c}.ilike."%${term}%"`).join(","));
  const { data, count, error } = await q.order("created_at", { ascending: false }).range((f.page - 1) * f.pageSize, f.page * f.pageSize - 1);
  // Asking for a page past the end isn't a failure.
  if (error && error.code !== "PGRST103") throw new Error(`orders: ${error.message}`);
  return { rows: ((data ?? []) as unknown as Row[]).map(toSummary), total: count ?? 0 };
}

import "server-only";
import { z } from "zod";
import { BUILT_IN_MEDIA } from "@/cms/media";
import { getRepository, type MediaAsset } from "@/cms/repository";
import { snapshot } from "@/cms/snapshot";
import type { AdminSection } from "@/lib/admin-sections";
import type { CustomerRow, OrderStatus, OrderSummary, PaymentStatus } from "@/types";
import { needStoreDb } from "./admin-gate";
import { must, serverDb } from "./db";
import { readStock } from "./live-data";
import type { LogSource } from "./log";
import { emailReady } from "./notify";
import { listOrders, mustOrder } from "./orders";
import { razorpayStatus } from "./razorpay";
import { readHiddenSections } from "./session";

/*
 * Everything the admin panel reads, answered by /api/admin/<name>. Reads are no server actions because the
 * browser runs those one at a time: a screen would wait for every request before its own. The names also stay
 * the same after a deployment, so a panel that was already open keeps working.
 * The route checks the administrator (and `section`, while a developer has it hidden) before anything here runs.
 */

function read<S extends z.ZodType, T>(input: S, run: (input: z.output<S>) => Promise<T>, section?: AdminSection) {
  return { input, run, section };
}
/** The same for orders, customers and everything else that lives only in the database. */
function store<S extends z.ZodType, T>(input: S, run: (input: z.output<S>) => Promise<T>, section?: AdminSection) {
  const checked = async (v: z.output<S>) => {
    needStoreDb();
    return run(v);
  };
  return read(input, checked, section);
}

const PAGE = 20;
const none = z.null();
const uuid = z.uuid("Unknown item");
const search = z.string().max(100).default("");
const page = z.number().int().min(1).max(100000);

export interface Paged<T> {
  rows: T[];
  total: number;
  pageSize: number;
}

/** Asking for a page past the end isn't a failure. */
const failedRead = (error: { code?: string } | null) => (error && error.code !== "PGRST103" ? error : null);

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

export const readDashboard = async () => must(await serverDb().rpc("admin_dashboard"), "dashboard") as DashboardData;

/* ------------------------------ Orders and customers ------------------------------ */

export const ORDER_STATUSES = ["pending", "confirmed", "processing", "shipped", "delivered", "cancelled", "returned"] as const;
const PAYMENTS = ["pending", "paid", "failed", "refund_due", "refunded", "void"] as const;
export const orderFilter = z.object({ search, status: z.enum(["all", ...ORDER_STATUSES]), payment: z.enum(["all", ...PAYMENTS]), page });
const customerFilter = z.object({ search, status: z.enum(["all", "active", "suspended"]), sort: z.enum(["newest", "spent", "orders", "name"]), page });

async function customers(f: z.output<typeof customerFilter>): Promise<Paged<CustomerRow>> {
  const data = must(await serverDb().rpc("admin_customers", { p_search: f.search.trim(), p_status: f.status, p_sort: f.sort, p_limit: PAGE, p_offset: (f.page - 1) * PAGE }), "customers") as Omit<Paged<CustomerRow>, "pageSize">;
  return { ...data, pageSize: PAGE };
}

async function customer(id: string): Promise<{ orders: OrderSummary[]; cities: string[]; activity: { at: string; text: string }[] }> {
  const db = serverDb();
  const [orders, addresses, reviews, messages, audit] = await Promise.all([
    listOrders({ search: "", status: "all", payment: "all", page: 1, pageSize: 20, customerId: id }),
    db.from("user_addresses").select("city, state").eq("user_id", id).limit(20),
    db.from("product_reviews").select("created_at, title, rating").eq("user_id", id).order("created_at", { ascending: false }).limit(10),
    db.from("contact_messages").select("created_at, topic").eq("user_id", id).order("created_at", { ascending: false }).limit(10),
    db.from("audit_logs").select("created_at, action, detail").eq("resource_type", "user").eq("resource_id", id).order("id", { ascending: false }).limit(10),
  ]);
  const activity = [
    ...orders.rows.map((o) => ({ at: o.date, text: `Placed order ${o.number}` })),
    ...must(reviews, "customer reviews").map((r) => ({ at: r.created_at as string, text: `Reviewed a product: “${r.title}” (${r.rating}/5)` })),
    ...must(messages, "customer messages").map((m) => ({ at: m.created_at as string, text: `Sent a message: ${m.topic || "no topic"}` })),
    ...must(audit, "customer audit").map((a) => ({ at: a.created_at as string, text: `${a.action.replace(/[._]/g, " ")}${a.detail ? `: ${a.detail}` : ""}` })),
  ].sort((a, b) => b.at.localeCompare(a.at));
  return { orders: orders.rows, cities: [...new Set(must(addresses, "customer addresses").map((a) => `${a.city}, ${a.state}`))], activity: activity.slice(0, 15) };
}

/* ------------------------------ Reviews and messages ------------------------------ */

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

const reviewFilter = z.object({ status: z.enum(["pending", "approved", "rejected"]), page });

async function reviews(f: z.output<typeof reviewFilter>): Promise<Paged<AdminReview>> {
  const { data, count, error } = await serverDb().from("product_reviews").select("id, product_id, author_name, rating, title, body, verified, status, created_at", { count: "exact" }).eq("status", f.status).order("created_at", { ascending: false }).range((f.page - 1) * PAGE, f.page * PAGE - 1);
  if (failedRead(error)) throw new Error(`reviews: ${error?.message}`);
  return { rows: (data ?? []).map((r) => ({ id: r.id, productId: r.product_id, author: r.author_name, rating: r.rating, title: r.title, body: r.body, verified: r.verified, status: r.status, date: r.created_at })), total: count ?? 0, pageSize: PAGE };
}

interface InboxData {
  messages: { id: string; name: string; email: string; phone: string; topic: string; orderNumber: string; message: string; status: "new" | "handled"; date: string }[];
  total: number;
  pageSize: number;
  subscribers: number;
  waiting: { productId: string; count: number }[];
}

const inboxFilter = z.object({ status: z.enum(["new", "handled"]), page });

async function inbox(f: z.output<typeof inboxFilter>): Promise<InboxData> {
  const db = serverDb();
  const [list, subs, restock] = await Promise.all([
    db.from("contact_messages").select("id, name, email, phone, topic, order_number, message, status, created_at", { count: "exact" }).eq("status", f.status).order("created_at", { ascending: false }).range((f.page - 1) * PAGE, f.page * PAGE - 1),
    db.from("newsletter_subscribers").select("email", { count: "exact", head: true }),
    // Counted by the database, one row per product that somebody is waiting for.
    db.from("products").select("id, restock_requests!inner(count)"),
  ]);
  if (failedRead(list.error)) throw new Error(`messages: ${list.error?.message}`);
  if (subs.error) throw new Error(`subscribers: ${subs.error.message}`);
  const waiting = must(restock, "restock requests").map((p) => ({ productId: p.id as string, count: p.restock_requests[0]?.count ?? 0 }));
  return {
    messages: (list.data ?? []).map((m) => ({ id: m.id, name: m.name, email: m.email, phone: m.phone, topic: m.topic, orderNumber: m.order_number, message: m.message, status: m.status, date: m.created_at })),
    total: list.count ?? 0,
    pageSize: PAGE,
    subscribers: subs.count ?? 0,
    waiting: waiting.sort((a, b) => b.count - a.count),
  };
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

const errorFilter = z.object({ kind: z.enum(["all", "failures", "access"]), search, page });

/** `ready` is false until migration 0003 has been applied to the database. */
async function errorLog(f: z.output<typeof errorFilter>): Promise<Paged<LoggedError> & { ready: boolean }> {
  let q = serverDb().from("error_log").select("id, source, status, code, route, message, request_id, hits, first_seen, last_seen", { count: "exact" });
  if (f.kind === "failures") q = q.gte("status", 500);
  if (f.kind === "access") q = q.in("status", [401, 403, 429]);
  // Only what a reference, route or code can hold, so the search can't change the query.
  const term = f.search.replace(/[^\w/ -]/g, "").trim();
  if (term) q = q.or(`request_id.ilike.%${term}%,route.ilike.%${term}%,code.ilike.%${term}%`);
  const { data, count, error } = await q.order("last_seen", { ascending: false }).range((f.page - 1) * PAGE, f.page * PAGE - 1);
  if (error?.code === "PGRST205" || error?.code === "42P01") return { ready: false, rows: [], total: 0, pageSize: PAGE };
  if (failedRead(error)) throw new Error(`error log: ${error?.message}`);
  return { ready: true, total: count ?? 0, pageSize: PAGE, rows: (data ?? []).map((r) => ({ id: r.id, source: r.source, status: r.status, code: r.code, route: r.route, message: r.message, reference: r.request_id, hits: r.hits, firstSeen: r.first_seen, lastSeen: r.last_seen })) };
}

/* ------------------------------ Integrations ------------------------------ */

/** Says what is configured, never the values. */
async function integrations(): Promise<{ razorpay: { ready: boolean; webhook: boolean; live: boolean }; email: boolean; lastWebhook: string | null }> {
  const { data, error } = await serverDb().from("payment_events").select("received_at").not("event_id", "like", "refund:%").order("id", { ascending: false }).limit(1);
  if (error) throw new Error(`webhooks: ${error.message}`);
  return { razorpay: razorpayStatus(), email: emailReady(), lastWebhook: data[0]?.received_at ?? null };
}

/* ------------------------------ The list ------------------------------ */

export const ADMIN_READS = {
  dashboard: store(none, readDashboard),
  stock: store(none, readStock),
  sections: store(none, readHiddenSections),
  orders: store(orderFilter, async (f): Promise<Paged<OrderSummary>> => ({ ...(await listOrders({ ...f, pageSize: PAGE })), pageSize: PAGE }), "orders"),
  order: store(uuid, mustOrder, "orders"),
  customers: store(customerFilter, customers),
  customer: store(uuid, customer),
  reviews: store(reviewFilter, reviews, "reviews"),
  inbox: store(inboxFilter, inbox, "messages"),
  errors: store(errorFilter, errorLog, "settings/errors"),
  integrations: store(none, integrations, "settings/payments"),
  // The website editor. These also work without a database, with content kept in files.
  snapshot: read(none, snapshot),
  history: read(
    none,
    async () => {
      const repo = getRepository();
      const [versions, audit] = await Promise.all([repo.listVersions(), repo.listAudit(200)]);
      return { versions, audit };
    },
    "website/versions",
  ),
  // Open while the Media section is hidden: product photos need the list too.
  media: read(none, async (): Promise<MediaAsset[]> => [...(await getRepository().listMedia()), ...BUILT_IN_MEDIA]),
};

type Reads = typeof ADMIN_READS;
export type ReadName = keyof Reads;
export type ReadInput<N extends ReadName> = z.input<Reads[N]["input"]>;
export type ReadResult<N extends ReadName> = Awaited<ReturnType<Reads[N]["run"]>>;

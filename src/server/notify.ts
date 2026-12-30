import "server-only";
import { getContent } from "@/cms/content";
import { RETURN_POLICY } from "@/constants/site";
import { formatPrice } from "@/lib/format";
import type { Order } from "@/types";
import { serverDb } from "./db";
import { logError } from "./log";
import { orderForStaff } from "./orders";
import { siteOrigin } from "./origin";

/*
 * Order emails through Resend's API. Nothing is sent (and nothing claims to be) until
 * RESEND_API_KEY and EMAIL_FROM are set; until then each message is recorded as "not_configured".
 */
export const emailReady = () => Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);

export type OrderEmail = "order_placed" | "payment_received" | "payment_failed" | "confirmed" | "processing" | "shipped" | "delivered" | "cancelled" | "returned" | "refund_started" | "refunded" | "admin_new_order";

const trackingText = ({ tracking: t }: Order) => [t.courier && `Courier: ${t.courier}.`, t.number && `Tracking number: ${t.number}.`, t.url && `Follow it here: ${t.url}`].filter(Boolean).join(" ");

const COPY: Record<OrderEmail, (o: Order) => { subject: string; text: string }> = {
  order_placed: (o) => ({ subject: `We've received your order ${o.number}`, text: "Thank you for your order. We'll confirm it shortly, and you pay when it arrives." }),
  payment_received: (o) => ({ subject: `Payment received for order ${o.number}`, text: "Thank you. Your payment is in and your order is confirmed." }),
  payment_failed: (o) => ({ subject: `The payment for order ${o.number} didn't go through`, text: "Your payment wasn't completed, so the order isn't confirmed yet. Open your order to try again before the time to pay runs out. If you have already paid, you can ignore this message." }),
  confirmed: (o) => ({ subject: `Order ${o.number} is confirmed`, text: "Your order is confirmed. We'll prepare it next." }),
  processing: (o) => ({ subject: `We're preparing order ${o.number}`, text: "Your pieces are being prepared for dispatch." }),
  shipped: (o) => ({ subject: `Order ${o.number} is on its way`, text: `Your order has left our studio. ${trackingText(o)}`.trim() }),
  delivered: (o) => ({ subject: `Order ${o.number} was delivered`, text: "We hope you love it. You can leave a review from the product page." }),
  cancelled: (o) => ({ subject: `Order ${o.number} was cancelled`, text: `Your order was cancelled. ${o.cancelReason === "store" && o.cancelNote ? `Reason: ${o.cancelNote}. ` : ""}${o.paymentStatus === "refund_due" ? "We'll refund your payment." : "You haven't been charged."}` }),
  returned: (o) => ({ subject: `Order ${o.number} came back to us`, text: "Your parcel came back to us." }),
  refund_started: (o) => ({ subject: `Your refund for order ${o.number} has started`, text: "We've started your refund. We'll tell you when it's done." }),
  refunded: (o) => ({ subject: `Refund for order ${o.number}`, text: "Your refund has been issued. Banks can take a few working days to show it." }),
  admin_new_order: (o) => ({ subject: `New order ${o.number}: ${formatPrice(o.total)}`, text: `${o.customerName} placed an order (${o.paymentMethod === "cod" ? "cash on delivery" : "paid online"}).` }),
};

/** Emails that repeat the rule on exchanges and returns. */
const WITH_POLICY: OrderEmail[] = ["order_placed", "payment_received", "confirmed", "shipped", "delivered"];

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

function render(o: Order, text: string, href: string, store: string) {
  const items = o.items.map((i) => `${i.name} (${i.size}, ${i.color}) × ${i.quantity}: ${formatPrice(i.price * i.quantity)}`);
  return {
    text: [text, "", ...items, "", `Total: ${formatPrice(o.total)}`, "", href, "", store].join("\n"),
    html: `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.6;color:#161513;max-width:560px"><p>${esc(text)}</p><ul>${items.map((i) => `<li>${esc(i)}</li>`).join("")}</ul><p><strong>Total: ${esc(formatPrice(o.total))}</strong></p><p><a href="${esc(href)}">View order ${esc(o.number)}</a></p><p>${esc(store)}</p></div>`,
  };
}

const send = (to: string, subject: string, body: { text: string; html: string }, key: string) =>
  fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json", "Idempotency-Key": key },
    body: JSON.stringify({ from: process.env.EMAIL_FROM, to: [to], subject, ...body }),
    signal: AbortSignal.timeout(15_000),
  });

/** Customers can turn these off in their account. Emails about money and cancellations always go out. */
const OPTIONAL: OrderEmail[] = ["confirmed", "processing", "shipped", "delivered"];

async function unwanted(orderId: string) {
  const { data, error } = await serverDb().from("orders").select("profiles(user_preferences(order_updates))").eq("id", orderId).maybeSingle();
  if (error) throw new Error(error.message);
  const prefs = (data?.profiles as unknown as { user_preferences: { order_updates: boolean } | { order_updates: boolean }[] | null } | null)?.user_preferences;
  return (Array.isArray(prefs) ? prefs[0] : prefs)?.order_updates === false;
}

/** Sends one order email at most once. Never throws: a mail problem must not affect the order. */
export async function notifyOrder(orderId: string, kind: OrderEmail) {
  try {
    if (OPTIONAL.includes(kind) && (await unwanted(orderId))) return;
    const db = serverDb();
    const claimed = await db.from("notifications").upsert({ order_id: orderId, kind, status: emailReady() ? "sending" : "not_configured" }, { onConflict: "order_id,kind", ignoreDuplicates: true }).select("kind");
    if (claimed.error) throw new Error(claimed.error.message);
    if (!claimed.data.length || !emailReady()) return;
    const order = await orderForStaff(orderId);
    if (!order) return;
    const { settings } = await getContent();
    const staff = kind === "admin_new_order";
    const to = staff ? process.env.ORDER_ALERT_EMAIL || settings.store.email : order.customerEmail;
    const copy = COPY[kind](order);
    const { subject } = copy;
    const text = WITH_POLICY.includes(kind) ? `${copy.text} ${RETURN_POLICY}.` : copy.text;
    const href = `${await siteOrigin()}${staff ? `/admin/orders?open=${order.id}` : `/account/orders/${order.id}`}`;
    const res = await send(to, subject, render(order, text, href, settings.store.name), `${orderId}-${kind}`);
    if (!res.ok) await logError({ source: "email", route: kind, status: 502, code: "BAD_GATEWAY", error: `The email provider answered ${res.status}` });
    const saved = await db.from("notifications").update({ status: res.ok ? "sent" : "failed", updated_at: new Date().toISOString() }).eq("order_id", orderId).eq("kind", kind);
    if (saved.error) throw new Error(saved.error.message);
  } catch (e) {
    await logError({ source: "email", route: kind, status: 500, code: "INTERNAL_ERROR", error: e });
  }
}

/** Tells customers who asked that a piece is back. Requests stay on the list until their email has gone out. */
export async function notifyRestock(productId: string) {
  if (!emailReady()) return;
  const sent: string[] = [];
  let refused = 0;
  /** Takes everybody who was told off the list. */
  const settle = async () => {
    if (!sent.length) return;
    const done = await serverDb().from("restock_requests").delete().eq("product_id", productId).in("user_id", sent.splice(0));
    if (done.error) await logError({ source: "email", route: "restock", status: 502, code: "BAD_GATEWAY", error: done.error.message });
  };
  try {
    const db = serverDb();
    const { data, error } = await db.from("restock_requests").select("user_id, profiles!inner(email)").eq("product_id", productId).limit(200);
    if (error) throw new Error(error.message);
    const { settings, catalog, soldOut = [] } = await getContent();
    // Just restocked: the shop's own copy may still count it as sold out.
    const product = [...catalog.products, ...soldOut].find((p) => p.id === productId);
    if (!product) return;
    const href = `${await siteOrigin()}/product/${product.slug}`;
    const text = `${product.name} is back in stock.`;
    for (const r of data) {
      const { email } = r.profiles as unknown as { email: string };
      const res = await send(email, text, { text: `${text}\n\n${href}\n\n${settings.store.name}`, html: `<p>${esc(text)}</p><p><a href="${esc(href)}">See ${esc(product.name)}</a></p><p>${esc(settings.store.name)}</p>` }, `restock-${productId}-${r.user_id}-${new Date().toISOString().slice(0, 10)}`);
      if (!res.ok) {
        refused = res.status;
        continue;
      }
      sent.push(r.user_id);
      // As we go: if the host stops this part way, hardly anybody is told twice.
      if (sent.length >= 10) await settle();
    }
    if (refused) await logError({ source: "email", route: "restock", status: 502, code: "BAD_GATEWAY", error: `The email provider answered ${refused}` });
  } catch (e) {
    await logError({ source: "email", route: "restock", status: 500, code: "INTERNAL_ERROR", error: e });
  }
  // Also when a later message failed.
  await settle();
}

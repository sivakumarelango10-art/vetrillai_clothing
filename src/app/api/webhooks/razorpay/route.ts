import { revalidateTag } from "next/cache";
import { after } from "next/server";
import { INVENTORY_TAG } from "@/cms/content";
import { must, serverDb } from "@/server/db";
import { toFailure } from "@/server/failure";
import { apiError, notAllowed } from "@/server/http";
import { logError } from "@/server/log";
import { notifyOrder } from "@/server/notify";
import { ensureCaptured, toPaise, webhookSignatureValid, type RazorpayPayment } from "@/server/razorpay";

/*
 * Razorpay webhook: the reliable record of a payment, even if the customer closes the page.
 * The signature is checked on the raw body, each event is applied once in one transaction, and
 * any failure answers 500 so Razorpay delivers the event again.
 */
interface Event {
  event: string;
  payload: { payment?: { entity: RazorpayPayment }; refund?: { entity: { id: string; amount: number } } };
}

const HANDLED = ["payment.authorized", "payment.captured", "payment.failed", "order.paid", "refund.processed"];

export const GET = notAllowed("POST");
export const PUT = GET;
export const PATCH = GET;
export const DELETE = GET;

export async function POST(request: Request) {
  if (Number(request.headers.get("content-length") ?? 0) > 500_000) return apiError(413, "The event is too large.");
  const raw = await request.text();
  if (!webhookSignatureValid(raw, request.headers.get("x-razorpay-signature") ?? "")) return apiError(401, "The signature is not valid.", { code: "INVALID_SIGNATURE" });

  let event: Event;
  try {
    event = JSON.parse(raw) as Event;
  } catch {
    return apiError(400, "The body is not valid JSON.");
  }
  let payment = event.payload?.payment?.entity;
  if (!HANDLED.includes(event.event) || !payment) return Response.json({ outcome: "ignored" });

  try {
    const db = serverDb();
    let type = event.event;
    if (type === "payment.authorized") {
      // Accounts on manual capture: take the money only for an open order of ours with the right amount.
      const { data: ours, error } = await db.from("payments").select("amount, orders!inner(status)").eq("provider_order_id", payment.order_id ?? "").eq("orders.status", "pending").maybeSingle();
      if (error) throw new Error(`authorized payment: ${error.message}`);
      if (!ours || toPaise(Number(ours.amount)) !== payment.amount) return Response.json({ outcome: "ignored" });
      payment = await ensureCaptured(payment);
      if (payment.status !== "captured") return Response.json({ outcome: "ignored" });
      type = "payment.captured";
    }
    const amount = type === "refund.processed" ? (event.payload.refund?.entity.amount ?? 0) : payment.amount;
    const outcome = must(
      await db.rpc("process_payment_event", {
        // Without an event id, the event and its subject identify it.
        p_event_id: request.headers.get("x-razorpay-event-id") ?? `${event.event}:${event.payload.refund?.entity.id ?? payment.id}`,
        p_type: type,
        p_provider_order_id: payment.order_id ?? "",
        p_provider_payment_id: payment.id,
        p_amount: amount / 100,
        p_currency: payment.currency,
        p_method: payment.method ?? "",
        p_reason: payment.error_description ?? "",
      }),
      "payment event",
    ) as string;

    if (outcome === "confirmed" || outcome === "refunded") {
      revalidateTag(INVENTORY_TAG, { expire: 0 });
      const column = type === "refund.processed" ? "provider_payment_id" : "provider_order_id";
      const { data: row, error } = await db.from("payments").select("order_id, status").eq(column, type === "refund.processed" ? payment.id : payment.order_id).maybeSingle();
      if (error) after(() => logError({ source: "payment", route: "order for email", status: 502, code: "BAD_GATEWAY", error: error.message }));
      else if (row && outcome === "confirmed") after(() => Promise.all([notifyOrder(row.order_id, "payment_received"), notifyOrder(row.order_id, "admin_new_order")]));
      else if (row?.status === "refunded") after(() => notifyOrder(row.order_id, "refunded"));
    }
    return Response.json({ outcome });
  } catch (e) {
    const { requestId } = toFailure("payment", `webhook ${event.event}`, e);
    return apiError(500, undefined, { requestId });
  }
}

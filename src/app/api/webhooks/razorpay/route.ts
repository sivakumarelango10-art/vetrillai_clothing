import { revalidateTag } from "next/cache";
import { after } from "next/server";
import { INVENTORY_TAG } from "@/cms/content";
import { must, serverDb } from "@/server/db";
import { toFailure } from "@/server/failure";
import { apiError, notAllowed } from "@/server/http";
import { logError } from "@/server/log";
import { notifyOrder, type OrderEmail } from "@/server/notify";
import { ensureCaptured, toPaise, webhookSignatureValid, type RazorpayPayment, type RefundStatus } from "@/server/razorpay";

/*
 * Razorpay webhook: the reliable record of a payment, even if the customer closes the page.
 * The signature is checked on the raw body, each event is applied once in one transaction, and
 * any failure answers 500 so Razorpay delivers the event again.
 */
interface Event {
  event: string;
  payload: { payment?: { entity: RazorpayPayment }; refund?: { entity: { id: string; amount: number; status?: RefundStatus } } };
}

const HANDLED = ["payment.authorized", "payment.captured", "payment.failed", "order.paid", "refund.created", "refund.processed", "refund.failed"];
/** What Razorpay says about the refund itself counts more than the event's name: "created" may already be processed. */
const REFUND_EVENT: Record<RefundStatus, string> = { pending: "refund.created", processed: "refund.processed", failed: "refund.failed" };
/** Emails for the customer and the team, once per order each. */
const EMAILS: Record<string, OrderEmail[]> = { confirmed: ["payment_received", "admin_new_order"], failed: ["payment_failed"], refund_started: ["refund_started"], refunded: ["refunded"] };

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
  const refund = event.payload?.refund?.entity;
  if (!HANDLED.includes(event.event) || !payment || (event.event.startsWith("refund.") && !refund)) return Response.json({ outcome: "ignored" });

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
    if (refund?.status && type.startsWith("refund.")) type = REFUND_EVENT[refund.status] ?? type;
    const isRefund = type.startsWith("refund.");
    const amount = isRefund ? refund!.amount : payment.amount;
    const outcome = must(
      await db.rpc("process_payment_event", {
        // Without an event id, the event and its subject identify it.
        p_event_id: request.headers.get("x-razorpay-event-id") ?? `${event.event}:${isRefund ? refund!.id : payment.id}`,
        p_type: type,
        p_provider_order_id: payment.order_id ?? "",
        p_provider_payment_id: payment.id,
        p_amount: amount / 100,
        p_currency: payment.currency,
        p_method: payment.method ?? "",
        p_reason: isRefund ? "" : (payment.error_description ?? ""),
        p_refund_id: isRefund ? refund!.id : "",
      }),
      "payment event",
    ) as string;

    if (outcome === "confirmed") revalidateTag(INVENTORY_TAG, { expire: 0 });
    if (outcome === "refund_failed") after(() => logError({ source: "payment", route: "refund", status: 502, code: "BAD_GATEWAY", error: "Razorpay reported that a refund failed. Start it again from the order." }));
    if (EMAILS[outcome]) {
      const { data: row, error } = await db.from("payments").select("order_id, status").eq(isRefund ? "provider_payment_id" : "provider_order_id", isRefund ? payment.id : payment.order_id).maybeSingle();
      if (error) after(() => logError({ source: "payment", route: "order for email", status: 502, code: "BAD_GATEWAY", error: error.message }));
      // Part of the money back isn't "your refund has been issued" yet.
      else if (row && (outcome !== "refunded" || row.status === "refunded")) after(() => Promise.all(EMAILS[outcome].map((kind) => notifyOrder(row.order_id, kind))));
    }
    return Response.json({ outcome });
  } catch (e) {
    const { requestId } = toFailure("payment", `webhook ${event.event}`, e);
    return apiError(500, undefined, { requestId });
  }
}

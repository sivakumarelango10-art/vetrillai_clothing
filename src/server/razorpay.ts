import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

/*
 * Razorpay over its REST API. The key secret and webhook secret stay on the server;
 * card details are entered only in Razorpay's own window and never reach this site.
 */
const API = "https://api.razorpay.com/v1";
export const MIN_RAZORPAY_AMOUNT_PAISE = 100;

const keyId = () => process.env.RAZORPAY_KEY_ID ?? "";
const keySecret = () => process.env.RAZORPAY_KEY_SECRET ?? "";

export const razorpayReady = () => Boolean(keyId() && keySecret());
export const razorpayStatus = () => ({ ready: razorpayReady(), webhook: Boolean(process.env.RAZORPAY_WEBHOOK_SECRET), live: keyId().startsWith("rzp_live_") });
export const publicKeyId = keyId;

export interface RazorpayPayment {
  id: string;
  order_id: string | null;
  amount: number;
  currency: string;
  status: "created" | "authorized" | "captured" | "refunded" | "failed";
  method?: string;
  error_description?: string | null;
}

async function call<T>(path: string, init: { method?: string; body?: unknown; headers?: Record<string, string> } = {}): Promise<T> {
  if (!razorpayReady()) throw new Error("Razorpay is not configured.");
  const res = await fetch(`${API}${path}`, {
    method: init.method ?? "GET",
    headers: { Authorization: `Basic ${Buffer.from(`${keyId()}:${keySecret()}`).toString("base64")}`, "Content-Type": "application/json", ...init.headers },
    body: init.body ? JSON.stringify(init.body) : undefined,
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  });
  const data = (await res.json().catch(() => null)) as (T & { error?: { code?: string; description?: string } }) | null;
  if (!res.ok || !data) throw new Error(`Razorpay ${init.method ?? "GET"} ${path.split("/")[1]} ${res.status}: ${data?.error?.description ?? "no details"}`);
  return data;
}

export const toPaise = (rupees: number) => Math.round(rupees * 100);

export const createRazorpayOrder = (o: { id: string; number: string; total: number; currency: string }) => {
  const amount = toPaise(o.total);
  if (!Number.isSafeInteger(amount) || amount < MIN_RAZORPAY_AMOUNT_PAISE) throw new Error("Razorpay orders must be at least 100 paise.");
  return call<{ id: string }>("/orders", { method: "POST", body: { amount, currency: o.currency, receipt: o.number, notes: { order_id: o.id } } });
};

export const fetchPayment = (id: string) => call<RazorpayPayment>(`/payments/${encodeURIComponent(id)}`);

export type RefundStatus = "pending" | "processed" | "failed";

/** `failedBefore` is how many refunds of this payment have failed: only then may the same payment be refunded anew. */
export const refundPayment = (paymentId: string, amount: number, failedBefore = 0) =>
  // One full refund per payment, even if the button is pressed twice.
  call<{ id: string; status: RefundStatus }>(`/payments/${encodeURIComponent(paymentId)}/refund`, { method: "POST", body: { amount: toPaise(amount) }, headers: { "X-Refund-Idempotency": `refund-${paymentId}${failedBefore ? `-${failedBefore}` : ""}` } });

/** Money is only ours once captured. Accounts set to manual capture leave payments "authorized". */
export async function ensureCaptured(p: RazorpayPayment): Promise<RazorpayPayment> {
  if (p.status !== "authorized") return p;
  try {
    return await call<RazorpayPayment>(`/payments/${encodeURIComponent(p.id)}/capture`, { method: "POST", body: { amount: p.amount, currency: p.currency } });
  } catch (e) {
    // The webhook may have captured it a moment earlier.
    const now = await fetchPayment(p.id);
    if (now.status === "captured") return now;
    throw e;
  }
}

function matches(payload: string, signature: string, secret: string) {
  if (!secret || !/^[0-9a-f]{64}$/i.test(signature)) return false;
  return timingSafeEqual(createHmac("sha256", secret).update(payload).digest(), Buffer.from(signature, "hex"));
}

export const checkoutSignatureValid = (orderId: string, paymentId: string, signature: string) => matches(`${orderId}|${paymentId}`, signature, keySecret());
export const webhookSignatureValid = (rawBody: string, signature: string) => matches(rawBody, signature, process.env.RAZORPAY_WEBHOOK_SECRET ?? "");

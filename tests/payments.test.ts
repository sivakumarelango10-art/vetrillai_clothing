import { createHmac } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({ rpc: vi.fn(), row: null as unknown }));
vi.mock("@/server/db", () => {
  const query = { select: () => query, eq: () => query, maybeSingle: async () => ({ data: db.row, error: null }) };
  return {
    serverDb: () => ({ rpc: db.rpc, from: () => query }),
    dbConfigured: () => true,
    outageStatus: () => null,
    must: (r: { data: unknown; error: { message: string } | null }) => {
      if (r.error) throw new Error(r.error.message);
      return r.data;
    },
  };
});
vi.mock("@/server/session", () => {
  class UserError extends Error {}
  return { UserError, AuthError: class AuthError extends UserError {} };
});
vi.mock("@/cms/repository", () => ({ RepositoryError: class RepositoryError extends Error {} }));
vi.mock("@/server/notify", () => ({ notifyOrder: vi.fn() }));
vi.mock("@/cms/content", () => ({ INVENTORY_TAG: "inventory" }));
vi.mock("next/cache", () => ({ revalidateTag: vi.fn() }));
vi.mock("next/server", () => ({ after: vi.fn() }));

import { POST } from "@/app/api/webhooks/razorpay/route";
import { verifyPayment } from "@/server/payments";
import { checkoutSignatureValid, createRazorpayOrder, refundPayment, toPaise, webhookSignatureValid } from "@/server/razorpay";

const sign = (text: string, secret: string) => createHmac("sha256", secret).update(text).digest("hex");
const payment = { id: "pay_1", order_id: "order_1", amount: 149900, currency: "INR", status: "captured", method: "upi" };

beforeEach(() => {
  vi.stubEnv("RAZORPAY_KEY_ID", "rzp_test_unit");
  vi.stubEnv("RAZORPAY_KEY_SECRET", "key-secret");
  vi.stubEnv("RAZORPAY_WEBHOOK_SECRET", "hook-secret");
  db.rpc.mockReset().mockResolvedValue({ data: "confirmed", error: null });
  db.row = { order_id: "o1", status: "captured" };
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("Razorpay signatures", () => {
  it("accepts only the right secret and the untouched text", () => {
    expect(checkoutSignatureValid("order_1", "pay_1", sign("order_1|pay_1", "key-secret"))).toBe(true);
    expect(checkoutSignatureValid("order_2", "pay_1", sign("order_1|pay_1", "key-secret"))).toBe(false);
    expect(checkoutSignatureValid("order_1", "pay_1", sign("order_1|pay_1", "wrong"))).toBe(false);
    expect(webhookSignatureValid("{}", "")).toBe(false);
    expect(webhookSignatureValid("{}", "zz".repeat(32))).toBe(false);
  });
  it("refuses everything when no secret is configured", () => {
    vi.stubEnv("RAZORPAY_WEBHOOK_SECRET", "");
    expect(webhookSignatureValid("{}", sign("{}", ""))).toBe(false);
  });
  it("converts to whole paise", () => expect(toPaise(1499.1)).toBe(149910));
  it("refuses Razorpay orders below 100 paise before making a request", async () => {
    const fetcher = vi.fn();
    vi.stubGlobal("fetch", fetcher);
    expect(() => createRazorpayOrder({ id: "o1", number: "VET-1", total: 0.99, currency: "INR" })).toThrow("at least 100 paise");
    expect(fetcher).not.toHaveBeenCalled();
  });
  it("creates an order at the 100-paise minimum", async () => {
    const fetcher = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(async () => Response.json({ id: "order_rzp" }));
    vi.stubGlobal("fetch", fetcher);
    await expect(createRazorpayOrder({ id: "o1", number: "VET-1", total: 1, currency: "INR" })).resolves.toEqual({ id: "order_rzp" });
    expect(JSON.parse(String(fetcher.mock.calls[0]?.[1].body))).toMatchObject({ amount: 100, currency: "INR" });
  });
});

describe("payment webhook", () => {
  const send = (body: unknown, { secret = "hook-secret", id = "evt_1" } = {}) => {
    const raw = JSON.stringify(body);
    return POST(new Request("http://localhost/api/webhooks/razorpay", { method: "POST", body: raw, headers: { "x-razorpay-signature": sign(raw, secret), "x-razorpay-event-id": id } }));
  };
  it("refuses a bad signature without touching the database", async () => {
    expect((await send({ event: "payment.captured", payload: { payment: { entity: payment } } }, { secret: "other" })).status).toBe(401);
    expect(db.rpc).not.toHaveBeenCalled();
  });
  it("passes the event id, so the database applies each event once", async () => {
    const res = await send({ event: "payment.captured", payload: { payment: { entity: payment } } });
    expect(await res.json()).toEqual({ outcome: "confirmed" });
    expect(db.rpc).toHaveBeenCalledWith("process_payment_event", expect.objectContaining({ p_event_id: "evt_1", p_amount: 1499, p_provider_order_id: "order_1" }));
  });
  it("ignores events it doesn't use", async () => {
    expect(await (await send({ event: "invoice.paid", payload: {} })).json()).toEqual({ outcome: "ignored" });
    expect(db.rpc).not.toHaveBeenCalled();
  });
  it("a refund counts as done only when Razorpay says it was processed", async () => {
    const refund = (event: string, status?: string) => send({ event, payload: { payment: { entity: payment }, refund: { entity: { id: "rfnd_1", amount: 149900, status } } } }, { id: `evt_${event}_${status}` });
    for (const [event, status, type] of [["refund.created", "pending", "refund.created"], ["refund.created", "processed", "refund.processed"], ["refund.processed", undefined, "refund.processed"], ["refund.failed", "failed", "refund.failed"]] as const) {
      await refund(event, status);
      expect(db.rpc).toHaveBeenLastCalledWith("process_payment_event", expect.objectContaining({ p_type: type, p_refund_id: "rfnd_1", p_provider_payment_id: "pay_1", p_amount: 1499 }));
    }
  });
  it("asks for the event again when the database fails, without leaking why", async () => {
    db.rpc.mockResolvedValue({ data: null, error: { message: "secret detail" } });
    const res = await send({ event: "payment.captured", payload: { payment: { entity: payment } } });
    expect(res.status).toBe(500);
    expect(await res.text()).not.toContain("secret detail");
  });
});

it("pressing refund twice sends the same key, a try after a failed refund a new one", async () => {
  const fetcher = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(async () => Response.json({ id: "rfnd_1", status: "pending" }));
  vi.stubGlobal("fetch", fetcher);
  for (const failed of [0, 0, 1]) await refundPayment("pay_1", 1499, failed);
  const keys = fetcher.mock.calls.map(([, init]) => new Headers(init.headers).get("x-refund-idempotency"));
  expect(keys[0]).toBe(keys[1]);
  expect(keys[2]).not.toBe(keys[0]);
  expect(keys[0]!.length).toBeGreaterThanOrEqual(10);
});

describe("payment check after checkout", () => {
  const input = { orderId: "order_1", paymentId: "pay_1", signature: sign("order_1|pay_1", "key-secret") };
  const razorpaySays = (p: unknown) => vi.stubGlobal("fetch", vi.fn(async () => Response.json(p)));
  it("confirms with the amount Razorpay reports", async () => {
    razorpaySays(payment);
    expect(await verifyPayment("u1", input)).toEqual({ outcome: "confirmed", id: "o1" });
    expect(db.rpc).toHaveBeenCalledWith("confirm_payment", expect.objectContaining({ p_amount: 1499 }));
  });
  it("refuses a forged signature, someone else's order, and an unpaid or different payment", async () => {
    razorpaySays(payment);
    await expect(verifyPayment("u1", { ...input, signature: sign("order_1|pay_1", "guess") })).rejects.toThrow(/couldn't verify/);
    db.row = null;
    await expect(verifyPayment("u2", input)).rejects.toThrow(/couldn't find/);
    db.row = { order_id: "o1" };
    razorpaySays({ ...payment, status: "failed" });
    await expect(verifyPayment("u1", input)).rejects.toThrow(/isn't complete/);
    razorpaySays({ ...payment, order_id: "order_9" });
    await expect(verifyPayment("u1", input)).rejects.toThrow(/isn't complete/);
    expect(db.rpc).not.toHaveBeenCalled();
  });
});

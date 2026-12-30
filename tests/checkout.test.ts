import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock("@/server/db", () => ({
  serverDb: () => ({ rpc: db.rpc }),
  dbConfigured: () => true,
  outageStatus: () => null,
  must: (r: { data: unknown }) => r.data,
}));
vi.mock("@/server/session", () => {
  class UserError extends Error {}
  return { UserError, AuthError: class AuthError extends UserError {}, getUser: vi.fn(), requireUser: async () => ({ id: "u1" }) };
});
vi.mock("@/cms/repository", () => ({ RepositoryError: class RepositoryError extends Error {} }));
vi.mock("@/cms/content", () => ({ INVENTORY_TAG: "inventory", getContent: async () => ({ catalog: { products: [] } }) }));
vi.mock("@/utils/supabase/server", () => ({ createClient: vi.fn() }));
vi.mock("@/server/account", () => ({ myAddresses: vi.fn() }));
vi.mock("@/server/notify", () => ({ notifyOrder: vi.fn() }));
vi.mock("@/server/rate-limit", () => ({ rateLimit: vi.fn(), RateLimitError: class RateLimitError extends Error {} }));
vi.mock("next/cache", () => ({ updateTag: vi.fn(), revalidateTag: vi.fn() }));
vi.mock("next/server", () => ({ after: vi.fn() }));

import { placeOrderAction } from "@/server/actions/shop";

const order = (over = {}) => ({
  key: "3f0c5a52-6a6e-4d0a-9a43-0d2f3c1b7a10",
  items: [{ productId: "p1", size: "M", color: "Rose", quantity: 1 }],
  coupon: "",
  delivery: "standard" as const,
  payment: "razorpay" as const,
  saveAddress: false,
  email: "buyer@example.com",
  expectedTotal: 1499,
  address: { fullName: "Test Buyer", phone: "9876543210", line1: "12 Test Street", line2: "", city: "Chennai", state: "Tamil Nadu", pincode: "600001" },
  ...over,
});

describe("placing an order that is paid online", () => {
  let released: boolean;
  let created: Record<string, unknown>;
  const soldOut = { ok: false, error: "out_of_stock", productId: "p1", size: "M", available: 0 };
  beforeEach(() => {
    vi.stubEnv("RAZORPAY_KEY_ID", "rzp_test_unit");
    vi.stubEnv("RAZORPAY_KEY_SECRET", "key-secret");
    vi.spyOn(console, "error").mockImplementation(() => {});
    released = false;
    created = { ok: true, repeated: false, id: "o1", number: "VET-1", payment: "razorpay" };
    db.rpc.mockReset().mockImplementation(async (name: string) => {
      if (name === "release_expired_orders") released = true;
      if (name === "quote_order") return { data: released ? { ok: true, total: 1499 } : soldOut, error: null };
      return { data: name === "create_order" ? created : null, error: null };
    });
  });

  it("sells the last piece when only an expired unpaid order still held it", async () => {
    expect(await placeOrderAction(order())).toMatchObject({ ok: true, data: { id: "o1" } });
  });

  it("returns the first order when the same request is sent again after it took the last piece", async () => {
    created.repeated = true;
    db.rpc.mockImplementation(async (name: string) => ({ data: name === "quote_order" ? soldOut : name === "create_order" ? created : null, error: null }));
    expect(await placeOrderAction(order())).toMatchObject({ ok: true, data: { id: "o1" } });
  });

  it("refuses a total below ₹1 before any order is made", async () => {
    db.rpc.mockImplementation(async (name: string) => ({ data: name === "quote_order" ? { ok: true, total: 0.99 } : created, error: null }));
    const res = await placeOrderAction(order({ expectedTotal: 0.99 }));
    expect(res.ok).toBe(false);
    expect(JSON.stringify(res)).toContain("at least ₹1");
    expect(db.rpc.mock.calls.map((c) => c[0])).not.toContain("create_order");
  });
});

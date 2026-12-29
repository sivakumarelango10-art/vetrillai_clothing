import { beforeEach, describe, expect, it } from "vitest";
import { buildSeedContent } from "@/cms/seed";
import { limitText, orderable } from "@/lib/quantity";
import { reachedSteps } from "@/lib/order-status";
import { trackingSchema } from "@/lib/schemas";
import { useCart } from "@/stores/cart";

/** Three pieces in M, none in L. */
const product = () => {
  const p = structuredClone(buildSeedContent()).catalog.products[0];
  const color = p.colors[0]?.name ?? "Default";
  return { ...p, sizes: ["M", "L"], variants: [{ id: "m", size: "M", color, sku: "", stock: 3 }, { id: "l", size: "L", color, sku: "", stock: 0 }], stock: 3, stockStatus: "low_stock" as const };
};
const bag = () => useCart.getState();

beforeEach(() => bag().clear());

describe("quantities in the bag", () => {
  it("a size with 3 pieces never goes above 3, however it is added", () => {
    expect(bag().addItem(product(), { size: "M", quantity: 2 })).toBe(2);
    expect(bag().addItem(product(), { size: "M", quantity: 2 })).toBe(1);
    expect(bag().addItem(product(), { size: "M" })).toBe(0);
    expect(bag().items[0].quantity).toBe(3);
    bag().updateQuantity(bag().items[0].key, 4, 3);
    expect(bag().items[0].quantity).toBe(3);
  });

  it("a size without pieces can't be added", () => {
    expect(bag().addItem(product(), { size: "L" })).toBe(0);
    expect(bag().items).toEqual([]);
  });

  it("zero, negative and broken numbers become 1, decimals lose their fraction", () => {
    bag().addItem(product(), { size: "M", quantity: 2 });
    const { key } = bag().items[0];
    for (const [typed, kept] of [[0, 1], [-4, 1], [Number.NaN, 1], [2.7, 2]]) {
      bag().updateQuantity(key, typed, 3);
      expect(bag().items[0].quantity).toBe(kept);
    }
    bag().clear();
    expect(bag().addItem(product(), { size: "M", quantity: -3 })).toBe(1);
  });

  it("a line above the stock can be lowered after somebody else bought", () => {
    bag().addItem(product(), { size: "M", quantity: 3 });
    bag().updateQuantity(bag().items[0].key, 2, 2);
    expect(bag().items[0].quantity).toBe(2);
  });

  it("the limit is said in words", () => {
    expect([orderable(3), orderable(0), orderable(-2), orderable(50)]).toEqual([3, 0, 0, 10]);
    expect([limitText(3), limitText(1)]).toEqual(["Only 3 pieces available.", "Only 1 piece available."]);
    expect(limitText(50)).toContain("up to 10");
  });
});

describe("orders", () => {
  it("a cancelled order shows only the steps it reached", () => {
    const at = reachedSteps({ date: "2026-12-01T10:00:00Z", timeline: [{ status: "pending", date: "2026-12-01T10:00:00Z", note: "" }, { status: "confirmed", date: "2026-12-02T10:00:00Z", note: "" }, { status: "cancelled", date: "2026-12-03T10:00:00Z", note: "" }] });
    expect([...at.keys()]).toEqual(["pending", "confirmed", "cancelled"]);
  });

  it("tracking takes secure links only, and needs the courier's name", () => {
    const ok = (v: object) => trackingSchema.safeParse(v).success;
    expect(ok({ courier: "Test Courier", number: "TC1", url: "https://courier.example/TC1" })).toBe(true);
    expect(ok({})).toBe(true);
    expect(ok({ number: "TC1" })).toBe(false);
    for (const url of ["javascript:alert(1)", "http://courier.example/1", "HTTPS://courier.example/1", "courier.example/1", "https://", "https://a b.example/"]) expect(ok({ courier: "Test Courier", url }), url).toBe(false);
  });
});

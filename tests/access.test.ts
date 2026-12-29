import { describe, expect, it } from "vitest";
import { availableFor, colorInStock, withStock } from "@/cms/catalog";
import { buildSeedContent } from "@/cms/seed";
import { landingPath, safePath } from "@/lib/safe-path";
import { profileSchema, registerSchema } from "@/lib/schemas";

describe("redirects after sign-in", () => {
  it("never leave the site", () => {
    for (const bad of ["https://evil.example", "//evil.example", "/\\evil.example", "/%5Cevil.example/..//evil.example", "javascript:alert(1)", "", null, "/\t/evil.example"]) {
      const to = safePath(bad, "/account");
      expect(new URL(to, "https://shop.example").origin).toBe("https://shop.example");
      expect(to.startsWith("//")).toBe(false);
    }
    expect(safePath("/checkout?x=1#a", "/")).toBe("/checkout?x=1#a");
  });
  it("send customers away from the admin panel", () => {
    expect(landingPath("user", "/admin/orders")).toBe("/");
    expect(landingPath("user", "/checkout")).toBe("/checkout");
    expect(landingPath("admin", null)).toBe("/admin");
    expect(landingPath("admin", "/admin/orders")).toBe("/admin/orders");
  });
  it("open the admin panel for an administrator who came from the store's account icon", () => {
    expect(landingPath("admin", "/account")).toBe("/admin");
    expect(landingPath("admin", "/account?x=1")).toBe("/admin");
    // The administrator can still place and follow an order of their own.
    expect(landingPath("admin", "/checkout")).toBe("/checkout");
    expect(landingPath("admin", "/account/orders/1")).toBe("/account/orders/1");
  });
  it("send customers to the homepage, or back to the page they were sent from", () => {
    for (const next of [undefined, null, "", "/account", "/account/", "/account?x=1", "https://evil.example"]) expect(landingPath("user", next), String(next)).toBe("/");
    for (const next of ["/checkout", "/checkout?step=review", "/product/silk-set", "/account/orders/1", "/account/settings"]) expect(landingPath("user", next)).toBe(next);
  });
});

it("a role sent with a form is dropped", () => {
  expect(registerSchema.parse({ fullName: "Test User", email: "t@example.com", phone: "", password: "Passw0rdx", role: "admin" })).not.toHaveProperty("role");
  expect(profileSchema.parse({ fullName: "Test User", phone: "", role: "admin", status: "active" })).toEqual({ fullName: "Test User", phone: "" });
});

describe("live stock", () => {
  const base = buildSeedContent().catalog.products[0];
  const variant = (id: string, size: "S" | "M", color: string, stock: number) => ({ id, size, color, stock, sku: "" }) as (typeof base.variants)[number];
  it("replaces the starting numbers", () => {
    const [p] = withStock([{ ...base, stock: 9, variants: [] }], { [base.id]: 2 });
    expect(p.stock).toBe(2);
    expect(withStock([{ ...base, stock: 9, variants: [] }], {})[0].stock).toBe(9);
  });
  it("is counted per size and colour", () => {
    const p = { ...base, sizes: ["S", "M"] as typeof base.sizes, colors: [{ name: "Red", hex: "#f00" }, { name: "Blue", hex: "#00f" }], variants: [variant("a", "S", "Red", 0), variant("b", "S", "Blue", 3), variant("c", "M", "Red", 0)] };
    expect(availableFor(p, "S", "Blue")).toBe(3);
    expect(availableFor(p, "M", "Blue")).toBe(0);
    expect(availableFor(p, "XXL", "Blue")).toBe(0);
    expect(colorInStock(p, "S")).toBe("Blue");
    expect(colorInStock(p, "M")).toBeNull();
  });
});

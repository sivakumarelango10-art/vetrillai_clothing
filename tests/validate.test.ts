import { describe, expect, it } from "vitest";
import { createSection, type Section, type SiteContent } from "@/cms/schema";
import { buildSeedContent } from "@/cms/seed";
import { validateContent } from "@/cms/validate";

const seed = () => structuredClone(buildSeedContent());
const issues = (c: unknown) => {
  const r = validateContent(c);
  return r.ok ? [] : r.issues;
};

describe("validateContent", () => {
  it("accepts the original site unchanged", () => {
    const c = seed();
    const r = validateContent(c);
    expect(issues(c)).toEqual([]);
    expect(r.ok && r.content.pages.map((p) => p.sections.length)).toEqual(c.pages.map((p) => p.sections.length));
  });

  it("reports an invalid section instead of silently dropping it", () => {
    const c = seed();
    const hero = c.pages.find((p) => p.kind === "home")!.sections[0] as Section<"hero">;
    hero.settings.primaryCta.href = "javascript:alert(1)";
    expect(issues(c).join()).toMatch(/link/);
  });

  it.each(["javascript:alert(1)", "//evil.example", "/\\\\evil.example", "http://insecure.example", "data:text/html,x"])("rejects the link %s", (href) => {
    const c = seed();
    c.header.navigation[0].href = href;
    expect(issues(c).length).toBeGreaterThan(0);
  });

  const broken: [string, (c: SiteContent) => void, RegExp][] = [
    ["a sale price above the price", (c) => (c.catalog.products[0].salePrice = c.catalog.products[0].price + 1), /sale price/],
    ["a published product without photos", (c) => (c.catalog.products[0].images = []), /image/],
    ["duplicate product addresses", (c) => (c.catalog.products[1].slug = c.catalog.products[0].slug), /more than once/],
    ["a missing category", (c) => (c.catalog.products[0].category = "gone"), /category/],
    ["removing the homepage", (c) => (c.pages = c.pages.filter((p) => p.kind !== "home")), /home page/],
    ["a percentage over 100", (c) => Object.assign(c.marketing.coupons[0], { type: "percent", value: 120 }), /percentage/],
    ["a bad colour", (c) => (c.theme.colors.primary = "red"), /hex/],
  ];
  it.each(broken)("rejects %s", (_name, change, message) => {
    const c = seed();
    change(c);
    expect(issues(c).join("\n")).toMatch(message);
  });

  it("rejects a page on a reserved address", () => {
    const c = seed();
    c.pages.push({ ...structuredClone(c.pages[0]), id: "page_x", kind: "standard", slug: "admin", sections: [createSection("richText") as Section] });
    expect(issues(c).join()).toMatch(/reserved/);
  });
});

import { describe, expect, it } from "vitest";
import { keepHidden } from "@/cms/hidden";
import type { SiteContent } from "@/cms/schema";
import { createSection } from "@/cms/schema";
import { buildSeedContent } from "@/cms/seed";
import { validateContent } from "@/cms/validate";
import { NAV } from "@/components/admin/nav";
import { HIDEABLE_SECTIONS, isStaff, sectionOf, type AdminSection } from "@/lib/admin-sections";
import { landingPath } from "@/lib/safe-path";

const WEBSITE = HIDEABLE_SECTIONS.filter((s) => s.startsWith("website/"));

describe("admin sections", () => {
  it("cover the whole menu except Dashboard, Analytics, Products and Customers", () => {
    const items = NAV.flatMap((g) => g.items);
    expect(items.filter((i) => !sectionOf(i.href)).map((i) => i.label)).toEqual(["Dashboard", "Analytics", "Products", "Customers"]);
    expect(items.flatMap((i) => sectionOf(i.href) ?? []).toSorted()).toEqual([...HIDEABLE_SECTIONS].toSorted());
  });
  it("are found from any address inside them", () => {
    expect(sectionOf("/admin/website/pages/abc?section=1")).toBe("website/pages");
    expect(sectionOf("/admin/orders/?open=1")).toBe("orders");
    for (const open of ["/admin", "/admin/products/vt-000", "/admin/customers", "/admin/analytics", "/admin/ordersx", "/orders"]) expect(sectionOf(open), open).toBeNull();
  });
  it("a developer signs in to the admin panel like an administrator", () => {
    expect(isStaff("developer") && isStaff("admin") && !isStaff("user")).toBe(true);
    expect(landingPath("developer", "/account")).toBe("/admin");
  });
});

describe("saving with hidden sections", () => {
  const stored = buildSeedContent();
  stored.pages[0].sections.push(createSection("products", { productIds: [stored.catalog.products[0].id, stored.catalog.products[1].id] }) as SiteContent["pages"][number]["sections"][number]);
  stored.pages[0].sections.push(createSection("promoBanner", { heading: "Sale" }) as SiteContent["pages"][number]["sections"][number]);

  /** Every part of the content changed, one place per section. */
  function tampered() {
    const c = structuredClone(stored);
    c.pages.forEach((p) => (p.title = "X"));
    c.header.logoAlt = "X";
    c.header.announcementBar.rotateSeconds = 9;
    c.footer.copyright = "X";
    c.theme.colors = { ...c.theme.colors, ...Object.fromEntries(Object.keys(c.theme.colors).map((k) => [k, "#123456"])) } as typeof c.theme.colors;
    c.theme.layout.grain = !c.theme.layout.grain;
    c.badges.lowStockThreshold = 42;
    c.catalog.categories[0].name = "X";
    c.catalog.collections[0].name = "X";
    c.marketing.coupons = [];
    c.marketing.campaigns = [];
    c.library = { testimonials: [], social: [], faq: [], policies: [] };
    c.settings.store.name = "X";
    c.settings.seo.defaultTitle = "X";
    c.settings.payments.upi = !c.settings.payments.upi;
    Object.assign(c.settings.commerce, { dispatchText: "X", shippingFee: 1, freeShippingThreshold: 2, priorityFee: 3, codEnabled: !c.settings.commerce.codEnabled, codFee: 4 });
    return c;
  }

  it("changes nothing at all when everything that can be hidden is hidden", () => {
    const kept = keepHidden(tampered(), stored, new Set(HIDEABLE_SECTIONS));
    // Categories and collections belong to Products, which nobody can hide.
    const { categories, collections } = tampered().catalog;
    expect(kept).toEqual({ ...stored, catalog: { ...stored.catalog, categories, collections } });
    expect(validateContent(kept).ok).toBe(true);
  });
  it("lets everything through when nothing is hidden", () => {
    expect(keepHidden(tampered(), stored, new Set())).toEqual(tampered());
  });
  it("protects the website sections and nothing else", () => {
    const next = tampered();
    const kept = keepHidden(next, stored, new Set(WEBSITE));
    expect(kept.pages).toEqual(stored.pages);
    expect(kept.footer).toEqual(stored.footer);
    expect(kept.theme.colors).toEqual(stored.theme.colors);
    expect(kept.header.logoAlt).toBe(stored.header.logoAlt);
    // These have a visible screen of their own.
    expect(kept.header.announcementBar).toEqual(next.header.announcementBar);
    expect(kept.theme.layout.grain).toBe(next.theme.layout.grain);
    expect(kept.settings).toEqual(next.settings);
    expect(kept.catalog).toEqual(next.catalog);
  });
  it("can't be got around by relabelling or adding pages", () => {
    const next = structuredClone(stored);
    next.pages.push({ ...structuredClone(stored.pages[0]), id: "evil", title: "Evil" });
    expect(keepHidden(next, stored, new Set<AdminSection>(["website/homepage"])).pages.filter((p) => p.kind === "home")).toEqual(stored.pages.filter((p) => p.kind === "home"));
    const about = next.pages.find((p) => p.kind === "about")!;
    about.kind = "standard";
    expect(keepHidden(next, stored, new Set<AdminSection>(["website/pages"])).pages.filter((p) => p.kind !== "home")).toEqual(stored.pages.filter((p) => p.kind !== "home"));
  });
  it("still removes a deleted product everywhere, and shows or hides banners", () => {
    const next = structuredClone(stored);
    const [gone, stays] = next.catalog.products.map((p) => p.id);
    next.catalog.products = next.catalog.products.filter((p) => p.id !== gone);
    next.catalog.collections.forEach((c) => (c.productIds = c.productIds.filter((id) => id !== gone)));
    const banner = next.pages[0].sections.at(-1)!;
    banner.visible = !banner.visible;
    const hidden = new Set<AdminSection>(WEBSITE);
    const kept = keepHidden(next, stored, hidden);
    const list = kept.pages[0].sections.at(-2)!;
    expect(list.type === "products" && list.settings.productIds).toEqual([stays]);
    expect(kept.catalog.collections.flatMap((c) => c.productIds)).not.toContain(gone);
    expect(kept.pages[0].sections.at(-1)!.visible).toBe(banner.visible);
    expect(keepHidden(next, stored, new Set<AdminSection>([...hidden, "marketing/banners"])).pages[0].sections.at(-1)!.visible).toBe(!banner.visible);
    expect(validateContent(kept).ok).toBe(true);
  });
});

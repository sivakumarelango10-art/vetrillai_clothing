import { describe, expect, it } from "vitest";
import { deriveStock, discountPercent, effectivePrice, productsForSection, resolveBadges } from "@/cms/catalog";
import { RETURN_POLICY } from "@/constants/site";
import { toPublicContent } from "@/cms/public";
import { campaignSchema, createSection, type Section } from "@/cms/schema";
import { buildSeedContent } from "@/cms/seed";
import { campaignStatus, couponHeldBack, forStorefront } from "@/cms/storefront-view";
import { themeToCss } from "@/cms/theme/css";
import { toCsv } from "@/lib/csv";

const NOW = Date.parse("2026-12-20T10:00:00Z");
const live = { preview: false, now: NOW };
const seed = () => structuredClone(buildSeedContent());
const home = (c: ReturnType<typeof seed>) => c.pages.find((p) => p.kind === "home")!;

describe("what visitors receive", () => {
  it("leaves out hidden sections, unpublished and scheduled products", () => {
    const c = seed();
    home(c).sections[1].visible = false;
    c.catalog.products[0].status = "draft";
    c.catalog.products[1].publishAt = "2026-12-21T00:00:00Z";
    const out = forStorefront(c, live);
    expect(home(out).sections.map((s) => s.id)).not.toContain(home(c).sections[1].id);
    const ids = out.catalog.products.map((p) => p.id);
    expect(ids).not.toContain(c.catalog.products[0].id);
    expect(ids).not.toContain(c.catalog.products[1].id);
    expect(forStorefront(c, { preview: false, now: Date.parse("2026-12-22") }).catalog.products.map((p) => p.id)).toContain(c.catalog.products[1].id);
    expect(out.catalog.collections.every((k) => k.productIds.every((id) => ids.includes(id)))).toBe(true);
  });

  it("a product leaves every list when all its sizes are sold, and comes back with one of them", () => {
    const c = seed();
    const p = c.catalog.products[0];
    const sizes = (m: number, l: number) => [{ id: "m", size: "M", color: "", sku: "", stock: m }, { id: "l", size: "L", color: "", sku: "", stock: l }];
    c.catalog.collections[0].productIds = [p.id, c.catalog.products[1].id];
    const listed = (out: ReturnType<typeof forStorefront>) => [out.catalog.products.some((x) => x.id === p.id), out.catalog.collections[0].productIds.includes(p.id), Boolean(out.soldOut?.some((x) => x.id === p.id))];
    p.variants = sizes(0, 0);
    expect(listed(forStorefront(c, live))).toEqual([false, false, true]);
    // The administrator's preview still shows it, and nothing was removed from the content.
    expect(listed(forStorefront(c, { ...live, preview: true })).slice(0, 2)).toEqual([true, true]);
    expect(c.catalog.products[0].id).toBe(p.id);
    p.variants = sizes(0, 1);
    expect(listed(forStorefront(c, live))).toEqual([true, true, false]);
    // Restocking doesn't bring back what isn't published.
    p.status = "draft";
    expect(listed(forStorefront(c, live))).toEqual([false, false, false]);
  });

  it("never exposes coupons, campaigns or their codes to the browser", () => {
    const text = JSON.stringify(toPublicContent(forStorefront(seed(), live)));
    for (const { code } of seed().marketing.coupons) if (code !== "WELCOME10") expect(text).not.toContain(`"code":"${code}"`);
    expect(JSON.parse(text).marketing?.coupons ?? []).toEqual([]);
  });

  it("the menu is Home, Shop, Our Story and Contact, and its Contact opens the contact page", () => {
    const menu = forStorefront(seed(), live).header.navigation;
    expect(menu.map((n) => [n.label, n.href, n.type])).toEqual([["Home", "/", "link"], ["Shop", "/shop", "link"], ["Our Story", "/about", "link"], ["Contact", "/contact", "link"]]);
  });

  it("says the same about exchanges and returns in the footer, the FAQ and every policy", () => {
    const { footer, library } = forStorefront(seed(), live);
    expect(footer.columns.flatMap((c) => c.links).find((l) => l.href === "/returns")?.label).toBe(RETURN_POLICY);
    expect(library.faq.flatMap((g) => g.items).find((i) => /returns\?/.test(i.q))?.a).toContain(RETURN_POLICY);
    expect(library.policies.find((p) => p.key === "returns")?.title).toBe(RETURN_POLICY);
    for (const key of ["returns", "terms", "shipping-policy"]) expect(JSON.stringify(library.policies.find((p) => p.key === key)?.sections), key).toContain(RETURN_POLICY);
    expect(JSON.stringify([footer, library])).not.toMatch(/returns are accepted|return & refund|returns & refunds/i);
  });

  it("every other contact link opens WhatsApp, with the store's own number until the admin enters another", () => {
    const c = seed();
    c.header.announcementBar.messages.push({ id: "help", text: "Questions?", href: "/contact", startsAt: "", endsAt: "" });
    c.settings.store.whatsapp = "";
    c.settings.store.instagram = "https://www.instagram.com/vetrillai_clothing/";
    const out = forStorefront(c, live);
    expect(out.settings.store).toMatchObject({ whatsapp: "https://wa.me/918610788698", instagram: "https://www.instagram.com/vetrillai_clothing?lqvp=cWF0ZGMzMWJtbjhs" });
    const contact = out.footer.columns.flatMap((x) => x.links).find((l) => l.label === "Contact Us");
    expect(contact?.href).toBe("https://wa.me/918610788698");
    expect(JSON.stringify([out.header.announcementBar, out.footer, out.pages])).not.toContain('"href":"/contact"');
    c.settings.store.whatsapp = "https://wa.me/911111111111";
    c.settings.store.instagram = "https://www.instagram.com/other/";
    expect(forStorefront(c, live).settings.store).toMatchObject({ whatsapp: "https://wa.me/911111111111", instagram: "https://www.instagram.com/other/" });
    expect(forStorefront(c, live).footer.columns.flatMap((x) => x.links).find((l) => l.label === "Contact Us")?.href).toBe("https://wa.me/911111111111");
  });
  it("runs campaigns only inside their dates", () => {
    const c = seed();
    const banner = createSection("promoBanner", { heading: "Pongal" }) as Section;
    home(c).sections.push(banner);
    const campaign = campaignSchema.parse({ id: "cmp_1", name: "Pongal", startsAt: "2026-12-19T00:00:00Z", endsAt: "2026-12-21T00:00:00Z", announcementText: "Pongal sale", sectionId: banner.id, couponCode: "WELCOME10" });
    c.marketing.campaigns = [campaign];
    const after = Date.parse("2026-12-22");
    const has = (now: number) => home(forStorefront(c, { preview: false, now })).sections.some((s) => s.id === banner.id);
    expect([has(NOW), has(after)]).toEqual([true, false]);
    expect(forStorefront(c, live).header.announcementBar.messages[0].text).toBe("Pongal sale");
    expect(couponHeldBack([campaign], "WELCOME10", NOW)).toBe(false);
    expect(couponHeldBack([campaign], "WELCOME10", after)).toBe(true);
    expect([campaignStatus(campaign, NOW), campaignStatus(campaign, after), campaignStatus({ ...campaign, enabled: false }, NOW)]).toEqual(["live", "ended", "paused"]);
  });
});

describe("catalogue", () => {
  it("prices and stock", () => {
    expect(effectivePrice({ price: 1999, salePrice: 1499 })).toBe(1499);
    expect(effectivePrice({ price: 1999, salePrice: 2500 })).toBe(1999);
    expect(discountPercent(2000, 1500)).toBe(25);
    const p = seed().catalog.products[0];
    const variants = [2, 1].map((stock, i) => ({ id: `v${i}`, size: "S" as const, color: String(i), sku: "", stock }));
    expect(deriveStock({ ...p, variants }, 10)).toMatchObject({ stock: 3, stockStatus: "low_stock" });
    expect(deriveStock({ ...p, variants: [], stock: 0 }, 10).stockStatus).toBe("out_of_stock");
  });

  it("badges: own badge first, sold out alone, disabled ones gone", () => {
    const c = seed();
    const p = { ...c.catalog.products[0], stockStatus: "in_stock" as const, price: 2000, salePrice: 1500, customBadge: { text: "Pre-order", bg: "#111111", fg: "#ffffff" } };
    expect(resolveBadges(p, c.badges)[0].label).toBe("Pre-order");
    expect(resolveBadges(p, c.badges)[1].label).toContain("25");
    expect(resolveBadges({ ...p, stockStatus: "out_of_stock" }, c.badges).map((b) => b.kind)).toEqual(["sold_out"]);
    c.badges.styles.sale.enabled = false;
    expect(resolveBadges(p, c.badges).some((b) => b.kind === "sale")).toBe(false);
  });

  it("hand-picked products keep their order", () => {
    const { catalog } = seed();
    const ids = [catalog.products[2].id, catalog.products[0].id];
    expect(productsForSection(catalog, { source: "manual", productIds: ids, collection: "", category: "", limit: 8 }).map((p) => p.id)).toEqual(ids);
  });
});

it("theme CSS reflects the chosen colour and stays inside the storefront scope", () => {
  const { theme } = seed();
  theme.colors.primary = "#123456";
  const css = themeToCss(theme);
  expect(JSON.stringify(css)).toContain("#123456");
  expect(JSON.stringify(css)).not.toContain("admin-theme");
});

it("CSV export quotes text and defuses formulas", () => {
  expect(toCsv([["a,b", 'say "hi"', "=1+1", -5]])).toBe(`"a,b","say ""hi""",'=1+1,-5`);
});

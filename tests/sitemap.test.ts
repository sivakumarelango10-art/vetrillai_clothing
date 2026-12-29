import { describe, expect, it } from "vitest";
import { deriveStock } from "@/cms/catalog";
import { buildSeedContent } from "@/cms/seed";
import { sitemapPaths } from "@/cms/sitemap";
import { forStorefront } from "@/cms/storefront-view";

const NOW = Date.parse("2026-12-20T10:00:00Z");
const seed = () => structuredClone(buildSeedContent());
const paths = (c: ReturnType<typeof seed>) => sitemapPaths(forStorefront(c, { preview: false, now: NOW }));

describe("the sitemap", () => {
  it("lists every page, collection and product a visitor can open, once", () => {
    const c = seed();
    const all = paths(c);
    expect(all).toEqual(expect.arrayContaining(["/", "/shop", "/about", "/contact", "/faq", "/shipping-policy", "/returns", "/privacy-policy", "/terms"]));
    const inStock = c.catalog.products.filter((p) => deriveStock(p).stock > 0);
    expect(inStock.length).toBeGreaterThan(5);
    for (const p of inStock) expect(all).toContain(`/product/${p.slug}`);
    for (const x of c.catalog.collections) expect(all).toContain(`/collections/${x.slug}`);
    expect(new Set(all).size).toBe(all.length);
    expect(all.filter((p) => /admin|account|checkout|cart|login|wishlist/.test(p))).toEqual([]);
  });

  it("leaves out what visitors can't see: drafts, scheduled and sold-out products, hidden pages and collections", () => {
    const c = seed();
    const [draft, later, gone] = c.catalog.products.filter((p) => deriveStock(p).stock > 0);
    draft.status = "draft";
    later.publishAt = "2026-12-21T00:00:00Z";
    gone.stock = 0;
    gone.variants.forEach((v) => (v.stock = 0));
    c.catalog.collections[0].visible = false;
    c.pages.push({ ...structuredClone(c.pages[0]), id: "sale", slug: "diwali-sale", kind: "campaign", visible: true }, { ...structuredClone(c.pages[0]), id: "secret", slug: "secret", kind: "campaign", visible: false });
    const all = paths(c);
    for (const p of [draft, later, gone]) expect(all, p.name).not.toContain(`/product/${p.slug}`);
    expect(all).not.toContain(`/collections/${c.catalog.collections[0].slug}`);
    expect(all).toContain("/p/diwali-sale");
    expect(all).not.toContain("/p/secret");
  });

  it("leaves out pages that name another address as the original", () => {
    const c = seed();
    const [copy, own] = c.catalog.products.filter((p) => deriveStock(p).stock > 0);
    copy.seo.canonical = `/product/${own.slug}`;
    own.seo.canonical = `/product/${own.slug}`;
    const all = paths(c);
    expect(all).not.toContain(`/product/${copy.slug}`);
    expect(all).toContain(`/product/${own.slug}`);
  });
});

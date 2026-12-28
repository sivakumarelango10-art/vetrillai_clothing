import { expect, test } from "@playwright/test";
import { BUYER, OWNER, PRODUCT, signIn } from "./helpers";

const PUBLIC = ["/", "/shop", `/product/${PRODUCT.slug}`, "/collections/linen-and-light", "/cart", "/wishlist", "/about", "/contact", "/faq", "/login", "/register", "/forgot-password", "/terms"];
const ACCOUNT = ["/account", "/account/orders", "/account/addresses", "/account/settings", "/checkout"];
const ADMIN = ["", "/analytics", "/products", "/products/vt-000", "/badges", "/categories", "/collections", "/inventory", "/orders", "/customers", "/reviews", "/messages", "/website/homepage", "/website/pages", "/website/header", "/website/footer", "/website/design", "/website/media", "/website/versions", "/marketing/campaigns", "/marketing/coupons", "/marketing/banners", "/marketing/announcements", "/content/faq", "/content/policies", "/settings/store", "/settings/payments", "/settings/errors", "/settings/account"].map((p) => `/admin${p}`);

for (const [name, email, paths] of [["public", "", PUBLIC], ["account", BUYER, ACCOUNT], ["admin", OWNER, ADMIN]] as const) {
  test(`${name} pages load without errors or sideways scrolling`, async ({ page }, info) => {
    test.setTimeout(120_000);
    if (email) await signIn(page, email);
    const problems: string[] = [];
    let at = "";
    page.on("console", (m) => m.type() === "error" && problems.push(`${at}: ${m.text()}`));
    page.on("pageerror", (e) => problems.push(`${at}: ${e.message}`));
    for (const path of paths) {
      at = path;
      const res = await page.goto(path);
      expect(res?.status(), path).toBe(200);
      await expect(page.locator("h1").first(), path).toBeAttached();
      await page.waitForTimeout(500);
      const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      if (over > 1) problems.push(`${path}: ${over}px too wide`);
      if (["/", "/checkout", "/account", "/admin", "/admin/orders", "/admin/customers", `/product/${PRODUCT.slug}`, "/admin/products/vt-000", "/login"].includes(path)) await page.screenshot({ path: `test-results/shots/${info.project.name}${path.replaceAll("/", "_")}.png` });
    }
    expect(problems).toEqual([]);
  });
}

test("the menu, search and bag open at the first tap, also right after the page loads, and close on another page", async ({ page, isMobile }) => {
  for (const [button, close] of [...(isMobile ? [["Open menu", "Close menu"]] : []), ["Search", "Close search"], [/^Shopping bag/, "Close bag"]] as const) {
    await page.goto("/shop");
    // The buttons work as soon as the page's scripts have started; the panels themselves load later.
    await page.waitForFunction(() => Object.keys(document.querySelector("header button") ?? {}).some((k) => k.startsWith("__reactProps")));
    await page.getByRole("button", { name: button, exact: typeof button === "string" }).locator("visible=true").first().click();
    await expect(page.getByRole("button", { name: close })).toBeVisible();
    await page.waitForTimeout(3000);
    await expect(page.getByRole("button", { name: close })).toBeVisible();
    await page.goBack().catch(() => null);
  }
  await page.goto("/shop");
  await page.waitForTimeout(3000);
  await page.getByRole("button", { name: "Search", exact: true }).locator("visible=true").first().click();
  await page.getByRole("dialog").getByRole("textbox").or(page.getByRole("dialog").getByRole("searchbox")).fill("silk");
  await page.locator("[role=dialog] a[href^='/product/']").first().click();
  await expect(page).toHaveURL(/\/product\//);
  await expect(page.getByRole("button", { name: "Close search" })).toHaveCount(0);
});

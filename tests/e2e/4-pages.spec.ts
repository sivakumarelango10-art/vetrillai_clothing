import { expect, test } from "@playwright/test";
import { BUYER, OWNER, PRODUCT, signIn } from "./helpers";

const PUBLIC = ["/", "/shop", `/product/${PRODUCT.slug}`, "/collections/linen-and-light", "/cart", "/wishlist", "/about", "/contact", "/faq", "/login", "/register", "/forgot-password", "/terms"];
const ACCOUNT = ["/account", "/account/orders", "/account/addresses", "/account/settings", "/checkout"];
const ADMIN = ["", "/analytics", "/products", "/products/vt-000", "/badges", "/categories", "/collections", "/inventory", "/orders", "/customers", "/reviews", "/messages", "/website/homepage", "/website/pages", "/website/header", "/website/footer", "/website/design", "/website/media", "/website/versions", "/marketing/campaigns", "/marketing/coupons", "/marketing/banners", "/marketing/announcements", "/content/faq", "/content/policies", "/settings/store", "/settings/payments", "/settings/account"].map((p) => `/admin${p}`);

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

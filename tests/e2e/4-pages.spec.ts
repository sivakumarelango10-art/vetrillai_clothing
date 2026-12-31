import { expect, test } from "@playwright/test";
import { BUYER, OWNER, PRODUCT, signIn, sql } from "./helpers";

const PUBLIC = ["/", "/shop", `/product/${PRODUCT.slug}`, "/collections/linen-and-light", "/cart", "/wishlist", "/about", "/contact", "/faq", "/login", "/register", "/forgot-password", "/terms"];
const ACCOUNT = ["/account", "/account/orders", "/account/notifications", "/account/addresses", "/account/settings", "/checkout"];
const ADMIN = ["", "/analytics", "/products", "/products/vt-000", "/products/new", "/products?view=categories", "/products?view=collections", "/badges", "/inventory", "/orders", "/customers", "/reviews", "/website/homepage", "/website/pages", "/website/header", "/website/footer", "/website/design", "/website/media", "/website/versions", "/marketing/campaigns", "/marketing/coupons", "/marketing/banners", "/marketing/announcements", "/content/faq", "/content/policies", "/settings/store", "/settings/payments", "/settings/errors", "/settings/account"].map((p) => `/admin${p}`);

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

// More sign-ins than one person may try in ten minutes.
test.beforeEach(() => sql("truncate private.rate_limits"));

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

const MENU = [["Home", "/"], ["Shop", "/shop"], ["Our Story", "/about"], ["Contact", "/contact"]] as const;

test("the menu is Home, Shop, Our Story and Contact: in one row on a computer, behind the menu button on smaller screens", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/faq");
  const wide = page.viewportSize()!.width >= 1280;
  const links = page.getByRole("navigation", { name: wide ? "Primary" : "Mobile" }).getByRole("link");
  const open = async () => {
    if (wide) return;
    await page.waitForFunction(() => Object.keys(document.querySelector("header button") ?? {}).some((k) => k.startsWith("__reactProps")));
    await page.getByRole("button", { name: "Open menu" }).locator("visible=true").click();
    await expect(links.first()).toBeVisible();
  };
  await open();
  await expect(links).toHaveText(MENU.map(([name]) => name));
  await expect(page.locator("header nav button")).toHaveCount(0);
  await page.waitForTimeout(700);
  const tops = await Promise.all((await links.all()).map(async (l) => Math.round((await l.boundingBox())!.y)));
  expect(new Set(tops).size).toBe(wide ? 1 : MENU.length);
  for (const [i, [name, path]] of MENU.entries()) {
    if (i) await open();
    await links.filter({ hasText: name }).click();
    await expect(page).toHaveURL((u) => u.pathname === path);
    await expect(page.locator("h1:visible").first()).toBeVisible();
    if (!wide) await expect(page.getByRole("button", { name: "Close menu" })).toHaveCount(0);
  }
  // The link of the page that is already open closes the menu too.
  if (!wide) {
    await open();
    await links.filter({ hasText: "Contact" }).click();
    await expect(page.getByRole("button", { name: "Close menu" })).toHaveCount(0);
  }
  expect(errors).toEqual([]);
});

test("the Instagram followers read the same in the footer, the gallery and the statistics", async ({ page }) => {
  await page.goto("/");
  const footer = page.getByRole("contentinfo").getByRole("link", { name: /16\.4K Followers/ });
  await expect(footer).toHaveAttribute("href", /^https:\/\/www\.instagram\.com\/vetrillai_clothing/);
  await expect(footer).toHaveAttribute("target", "_blank");
  await expect(page.locator("main").getByRole("link", { name: "16.4K Followers" })).toHaveAttribute("href", /instagram\.com\/vetrillai_clothing/);
  const stat = page.locator("main").getByText("Women in our Instagram community");
  await stat.scrollIntoViewIfNeeded();
  await expect(stat.locator("xpath=..")).toContainText("16.4K");
  expect(await page.content()).not.toMatch(/14\.8k/i);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});

test("the rule on exchanges and returns reads the same everywhere", async ({ page }) => {
  const rule = "No Exchanges or Returns 🚫";
  await page.goto("/returns");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(rule);
  for (const path of ["/terms", "/shipping-policy"]) {
    await page.goto(path);
    await expect(page.locator("main").getByText(rule).first()).toBeVisible();
  }
  await page.goto("/faq");
  await page.getByRole("button", { name: "Exchanges, Returns & Care" }).click();
  await expect(page.locator("main").getByText(rule).first()).toBeVisible();
  await expect(page.getByRole("contentinfo").getByRole("link", { name: rule })).toHaveAttribute("href", "/returns");
  await page.goto("/shop");
  await page.locator('main a[href^="/product/"]').first().click();
  await expect(page).toHaveURL(/\/product\//);
  await expect(page.locator("main").getByRole("link", { name: rule })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});

test("an order fits the screen, for the customer and in the admin panel", async ({ browser }, info) => {
  test.setTimeout(90_000);
  const orders = await sql<{ id: string; status: string }>("select distinct on (status) id, status from public.orders where status in ('delivered', 'cancelled') order by status, created_at");
  expect(orders.map((o) => o.status)).toEqual(["cancelled", "delivered"]);
  for (const [email, path, name] of [[BUYER, "/account/orders/", "customer"], [OWNER, "/admin/orders?open=", "admin"]] as const) {
    const page = await (await browser.newContext(info.project.use)).newPage();
    await signIn(page, email);
    for (const o of orders) {
      await page.goto(`${path}${o.id}`);
      const box = name === "admin" ? page.getByRole("dialog") : page.locator("main");
      await expect(box.getByText(o.status === "delivered" ? "Delivered" : "Cancelled").first()).toBeVisible();
      const over = await box.evaluate((el) => Math.max(el.scrollWidth - el.clientWidth, document.documentElement.scrollWidth - document.documentElement.clientWidth));
      expect(over, `${name} ${o.status}`).toBeLessThanOrEqual(1);
      if (name === "customer") await expect(box.getByRole("link", { name: "No Exchanges or Returns 🚫" })).toBeVisible();
      await page.waitForTimeout(800);
      await page.screenshot({ path: `test-results/shots/${info.project.name}_${name}_${o.status}.png`, fullPage: name === "customer" });
    }
  }
});

test("the sitemap lists only pages that open and may be found, and robots.txt points to it", async ({ page, request }) => {
  test.setTimeout(90_000);
  const robots = await request.get("/robots.txt");
  expect(robots.status()).toBe(200);
  expect(await robots.text()).toMatch(/Sitemap: https?:\/\/\S+\/sitemap\.xml/);
  const res = await request.get("/sitemap.xml");
  expect(res.headers()["content-type"]).toContain("xml");
  const paths = [...(await res.text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname);
  expect(paths.filter((p) => p.startsWith("/product/")).length).toBeGreaterThan(5);
  for (const path of paths) {
    const answer = await page.goto(path, { waitUntil: "domcontentloaded" });
    expect(answer!.status(), path).toBe(200);
    expect(new URL(page.url()).pathname, path).toBe(path);
    await expect(page.locator('meta[name="robots"][content*="noindex"]'), path).toHaveCount(0);
    expect(new URL((await page.locator('link[rel="canonical"]').first().getAttribute("href"))!).pathname, path).toBe(path);
  }
});

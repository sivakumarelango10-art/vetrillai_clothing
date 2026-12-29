import { expect, test, type Page } from "@playwright/test";
import { BUYER, DEVELOPER, OWNER, PRODUCT, signIn, sql } from "./helpers";

/* Admin screens load side by side, show what they already know, and survive a new version of the site. */

/** Holds the answers of some admin reads until it is released, as on a very slow connection. */
async function hold(page: Page, ...names: string[]) {
  let release = () => {};
  const held = new Promise<void>((done) => (release = done));
  await page.route(new RegExp(`/api/admin/(${names.join("|")})$`), async (route) => {
    await held;
    await route.continue().catch(() => {}); // the page may be gone by then
  });
  return release;
}
const figures = (page: Page) => page.getByText("Average paid order", { exact: true });
const go = (page: Page, name: string) => page.getByRole("navigation").getByRole("link", { name, exact: true }).first().click();

// More sign-ins than one person may try in ten minutes.
test.beforeEach(() => sql("truncate private.rate_limits"));

test("a slow request doesn't hold up the screen that is open", async ({ page }) => {
  await signIn(page, OWNER);
  const release = await hold(page, "stock", "sections", "dashboard");
  await page.goto("/admin/customers");
  await expect(page.getByText(BUYER).first()).toBeVisible({ timeout: 5000 });
  // The dashboard and Analytics get their numbers together with the page.
  await page.goto("/admin/analytics");
  await expect(figures(page)).toBeVisible({ timeout: 5000 });
  release();
});

test("a screen says that it is loading, and shows its last numbers at once when it is opened again", async ({ page }) => {
  await signIn(page, OWNER);
  const first = await hold(page, "customers");
  await page.goto("/admin/customers");
  await expect(page.getByRole("main").getByText("Loading…")).toBeVisible();
  first();
  await expect(page.getByText(BUYER).first()).toBeVisible();
  await page.unrouteAll({ behavior: "wait" });
  await go(page, "Products");
  await expect(page.getByRole("heading", { level: 1, name: "Products" })).toBeVisible();
  const second = await hold(page, "customers");
  await go(page, "Customers");
  await expect(page.getByText(BUYER).first()).toBeVisible({ timeout: 2000 });
  second();
});

test("signing out leaves nothing of the admin panel in memory", async ({ page }) => {
  await signIn(page, OWNER);
  await go(page, "Customers");
  await expect(page.getByText(BUYER).first()).toBeVisible();
  await page.getByRole("button", { name: /sign out/i }).first().click();
  await expect(page).not.toHaveURL(/\/admin/);
  const release = await hold(page, "customers");
  await signIn(page, DEVELOPER);
  await go(page, "Customers");
  await expect(page.getByRole("heading", { level: 1, name: "Customers" })).toBeVisible();
  await expect(page.getByRole("main").getByText("Loading…")).toBeVisible();
  await expect(page.getByText(BUYER)).toHaveCount(0);
  release();
  await expect(page.getByText(BUYER).first()).toBeVisible();
});

test("a page from before an update says so and keeps what was typed", async ({ page }) => {
  await signIn(page, OWNER);
  await page.goto(`/admin/products/${PRODUCT.id}`);
  const name = page.getByLabel("Name", { exact: true });
  await name.fill("Not saved yet");
  // An action the server doesn't know, exactly what a tab from an older deployment sends.
  await page.route("**/admin/products/**", (route) => {
    const headers = route.request().headers();
    return route.continue({ headers: headers["next-action"] ? { ...headers, "next-action": headers["next-action"].replace(/.{8}$/, "00000000") } : headers });
  });
  await page.getByRole("button", { name: "Save draft" }).click();
  await expect(page.getByText(/The site was updated while this page was open/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Reload", exact: true })).toBeVisible();
  await expect(name).toHaveValue("Not saved yet");
});

test("admin reads refuse other sites, unknown names and broken input", async ({ page }) => {
  await signIn(page, OWNER);
  const post = (name: string, data: unknown, headers: Record<string, string> = {}) => page.request.post(`/api/admin/${name}`, { data: JSON.stringify(data), headers: { "content-type": "application/json", ...headers } });
  expect((await post("dashboard", null)).status()).toBe(200);
  expect((await post("dashboard", null)).headers()["cache-control"]).toBe("no-store");
  expect((await post("dashboard", null, { origin: "https://evil.example" })).status()).toBe(403);
  expect((await post("dashboard", null, { origin: "null" })).status()).toBe(403);
  for (const name of ["nothing", "constructor", "__proto__"]) expect((await post(name, null)).status(), name).toBe(404);
  expect((await post("order", "1; drop table orders")).status()).toBe(422);
  expect((await post("orders", { status: "everything", payment: "all", page: 1 })).status()).toBe(422);
  expect((await page.request.get("/api/admin/dashboard")).status()).toBe(405);
});

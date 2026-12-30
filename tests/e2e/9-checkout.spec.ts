import { devices, expect, test, type Page } from "@playwright/test";
import { BUYER, PASSWORD, PRODUCT, field, fillSignIn, formReady, mailLink, service, signIn, sql } from "./helpers";

const WHATSAPP = "https://wa.me/918610788698";
const INSTAGRAM = "https://www.instagram.com/vetrillai_clothing?lqvp=cWF0ZGMzMWJtbjhs";
const NEW = "newshopper@example.com";
const address = { fullName: "Test Buyer", phone: "9876543210", line1: "12 Temple Street", city: "Chennai", state: "Tamil Nadu", pincode: "600004" };

const orders = async () => (await sql<{ n: number }>("select count(*)::int n from public.orders"))[0].n;
const bag = (page: Page) => page.evaluate(() => (JSON.parse(localStorage.getItem("vetrillai-cart")!).state.items as { productId: string; size: string; color: string; quantity: number }[]).map(({ productId, size, color, quantity }) => ({ productId, size, color, quantity })));
const step = (page: Page) => page.getByRole("list", { name: "Checkout progress" }).locator("[aria-current=step]");
const fits = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);

/** The tests never call the real PIN code directory. */
const pincodes = (page: Page, answer: (pin: string) => { status?: number; json: unknown }) =>
  page.route("**/api/pincode/*", (route) => route.fulfill(answer(new URL(route.request().url()).pathname.split("/").pop()!)));

async function fillAddress(page: Page) {
  await pincodes(page, () => ({ json: { place: { district: address.city, state: address.state } } }));
  for (const [name, value] of Object.entries(address)) {
    const field = page.locator(`main [name="${name}"]`);
    if (name === "state") await field.selectOption(value);
    else await field.fill(value);
  }
}

/** Two pieces in size M, straight to the checkout. */
async function buyTwo(page: Page) {
  await page.goto(`/product/${PRODUCT.slug}`);
  await page.getByRole("button", { name: "Size M", exact: true }).first().click();
  await page.locator("main").getByRole("button", { name: "Increase quantity" }).first().click();
  await page.getByRole("button", { name: "Buy it now" }).click();
}

test.beforeEach(async () => {
  await sql("truncate private.rate_limits");
  await sql("delete from public.user_addresses");
  await sql("update public.product_inventory set quantity = 20 where id = $1", [PRODUCT.id]);
});
test.afterAll(() => sql("delete from auth.users where email = $1", [NEW]));

test("the PIN code fills in the district and state, which stay editable", async ({ page }) => {
  await buyTwo(page);
  await expect(page).toHaveURL(/\/login\?next=%2Fcheckout$/);
  await fillSignIn(page, BUYER);
  await expect(page).toHaveURL(/\/checkout$/);
  const places: Record<string, { district: string; state: string }> = { "641001": { district: "Coimbatore", state: "Tamil Nadu" }, "682001": { district: "Ernakulam", state: "Kerala" } };
  await pincodes(page, (pin) => (pin === "500001" ? { status: 502, json: {} } : { json: { place: places[pin] ?? null } }));
  const [pin, city, state] = ["pincode", "city", "state"].map((n) => page.locator(`main [name="${n}"]`));
  await pin.fill("64100");
  await expect(city).toHaveValue("");
  await pin.fill("641001");
  await expect(city).toHaveValue("Coimbatore");
  await expect(state).toHaveValue("Tamil Nadu");
  await pin.fill("682001");
  await expect(city).toHaveValue("Ernakulam");
  await expect(state).toHaveValue("Kerala");
  await city.fill("Kochi");
  // An unknown code or a directory that is down changes nothing and stops nobody.
  await pin.fill("999999");
  await expect(page.getByText("We couldn't find this PIN code")).toBeVisible();
  await pin.fill("500001");
  await expect(page.getByText("We couldn't look up this PIN code")).toBeVisible();
  await expect(city).toHaveValue("Kochi");
  await fits(page);

  await pincodes(page, (code) => ({ json: { place: places[code] ?? null } }));
  await page.goto("/account/addresses");
  await page.getByRole("button", { name: "Add a new address" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.locator('[name="pincode"]').fill("641001");
  await expect(dialog.locator('[name="city"]')).toHaveValue("Coimbatore");
  await expect(dialog.locator('[name="state"]')).toHaveValue("Tamil Nadu");
});

test("a guest who buys signs in and goes on at the checkout, step by step, and only the last button orders", async ({ page }) => {
  test.setTimeout(90_000);
  const before = await orders();
  await buyTwo(page);
  await expect(page).toHaveURL(/\/login\?next=%2Fcheckout$/);
  await expect(page.getByRole("heading", { name: "Sign in to continue" })).toBeVisible();
  const chosen = await bag(page);
  expect(chosen).toMatchObject([{ productId: PRODUCT.id, size: "M", quantity: 2 }]);
  // Going back and pressing it again doesn't add the same pieces twice.
  await buyTwo(page);
  await expect(page).toHaveURL(/\/login\?next=%2Fcheckout$/);
  expect(await bag(page)).toEqual(chosen);

  await fillSignIn(page, BUYER);
  await expect(page).toHaveURL(/\/checkout$/);
  expect(await bag(page)).toEqual(chosen);

  // 1. Details: nothing goes on until they are right, also not through the address bar.
  await expect(step(page)).toContainText("Details");
  await expect(page.getByRole("button", { name: /^Confirm/ })).toHaveCount(0);
  await page.locator('main [name="fullName"]').fill("");
  await page.getByRole("button", { name: "Continue to payment" }).click();
  await expect(page.getByRole("alert").filter({ hasText: /name/i }).first()).toBeVisible();
  await expect(step(page)).toContainText("Details");
  await page.goto("/checkout?step=review");
  await expect(step(page)).toContainText("Details");
  await fillAddress(page);
  await page.screenshot({ path: "test-results/checkout-1.png", fullPage: true });
  await page.getByRole("button", { name: "Continue to payment" }).click();

  // 2. Delivery and payment.
  await expect(page).toHaveURL(/step=payment$/);
  await expect(page.getByRole("heading", { name: "Delivery and payment" })).toBeFocused();
  await page.getByRole("radio", { name: /Priority/ }).click();
  await page.getByRole("radio", { name: /Cash on Delivery/ }).click();
  await page.screenshot({ path: "test-results/checkout-2.png", fullPage: true });
  await page.getByRole("button", { name: "Continue to review" }).click();

  // 3. Everything that will be ordered, with the server's price.
  await expect(page).toHaveURL(/step=review$/);
  const main = page.locator("main");
  const line = main.getByRole("list", { name: "Products in this order" }).getByRole("listitem");
  await expect(line).toHaveCount(1);
  for (const text of [PRODUCT.name, "Size M", "Qty 2"]) await expect(line).toContainText(text);
  await expect(page.locator("main").getByRole("link", { name: "No Exchanges or Returns 🚫" })).toBeVisible();
  for (const text of [address.fullName, address.line1, "Priority dispatch", "Cash on Delivery"]) await expect(main.getByText(text).first()).toBeVisible();
  const summary = page.getByRole("complementary", { name: "Order summary" });
  const [{ total }] = [(await service().rpc("quote_order", { p_user: null, p_items: chosen, p_coupon: "", p_delivery: "priority", p_payment: "cod" })).data];
  const confirm = page.getByRole("button", { name: /^Confirm order/ });
  await expect(confirm).toBeEnabled();
  await expect(confirm).toContainText(total.toLocaleString("en-IN"));
  for (const text of ["Subtotal (2 items)", "Shipping", "Priority dispatch", "Cash on Delivery handling", "Total"]) await expect(summary.getByText(text, { exact: true })).toBeVisible();
  await page.screenshot({ path: "test-results/checkout-3.png", fullPage: true });

  // Reloading, the back button and signing in again keep the step and what was entered.
  await page.reload();
  await expect(step(page)).toContainText("Review");
  await page.goBack();
  await expect(step(page)).toContainText("Payment");
  await expect(page.getByRole("radio", { name: /Priority/ })).toBeChecked();
  await page.goForward();
  await expect(step(page)).toContainText("Review");
  await page.context().clearCookies();
  await confirm.click();
  await expect(page.getByText("Please sign in to continue.")).toBeVisible();
  expect(await orders()).toBe(before);
  // The page goes to the sign-in page by itself; the button in the message leads to the same address.
  await expect(page).toHaveURL(/\/login\?next=%2Fcheckout%3Fstep%3Dreview$/);
  await page.locator("[data-sonner-toast]").getByRole("button", { name: "Sign in" }).click();
  await page.waitForLoadState("load");
  await expect(page).toHaveURL(/\/login\?next=%2Fcheckout%3Fstep%3Dreview$/);
  await fillSignIn(page, BUYER);
  await expect(page).toHaveURL(/\/checkout\?step=review$/);
  await expect(main.getByText(address.line1).first()).toBeVisible();

  // Changing the address leads back to the review.
  await page.getByRole("button", { name: "Change address" }).click();
  await expect(step(page)).toContainText("Details");
  await page.locator('main [name="line1"]').fill("14 Temple Street");
  await page.getByRole("button", { name: "Continue to payment" }).click();
  await page.getByRole("button", { name: "Continue to review" }).click();
  await expect(main.getByText("14 Temple Street").first()).toBeVisible();

  expect(await orders()).toBe(before);
  await confirm.click();
  await expect(page).toHaveURL(/\/account\/orders\/[0-9a-f-]{36}$/, { timeout: 20_000 });
  expect(await orders()).toBe(before + 1);
  const [order] = await sql<{ total: string; quantity: number; size: string; line1: string }>("select o.total, i.quantity, i.size, o.shipping_address->>'line1' line1 from public.orders o join public.order_items i on i.order_id = o.id order by o.created_at desc limit 1");
  expect({ ...order, total: Number(order.total) }).toEqual({ total, quantity: 2, size: "M", line1: "14 Temple Street" });
  expect(await bag(page)).toEqual([]);
  expect(await page.evaluate(() => sessionStorage.getItem("vetrillai-checkout"))).toBeNull();
});

test("a guest who registers instead comes back to the checkout with the same bag", async ({ page }) => {
  await buyTwo(page);
  await expect(page).toHaveURL(/\/login\?next=%2Fcheckout$/);
  const chosen = await bag(page);
  await page.getByRole("link", { name: "Create an account" }).click();
  await expect(page).toHaveURL(/\/register\?next=%2Fcheckout$/);
  await formReady(page);
  await field(page, "Full name").fill("New Shopper");
  await field(page, "Email address").fill(NEW);
  await field(page, "Password").fill(PASSWORD);
  await field(page, "Confirm password").fill(PASSWORD);
  await page.getByRole("checkbox").first().check();
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("heading", { name: "Check your inbox" })).toBeVisible();
  await page.goto(await mailLink(NEW));
  await expect(page).toHaveURL(/\/checkout$/);
  await expect(step(page)).toContainText("Details");
  expect(await bag(page)).toEqual(chosen);
  await expect(page.locator('main [name="fullName"]')).toHaveValue("New Shopper");
});

test("the checkout, the contact links and the Instagram button on a phone", async ({ browser }) => {
  const page = await (await browser.newContext({ ...devices["Pixel 7"], reducedMotion: "reduce" })).newPage();
  const instagram = page.getByRole("link", { name: "Vetrillai on Instagram" }).last();
  await page.goto(`/product/${PRODUCT.slug}`);
  await expect(instagram).toHaveAttribute("href", INSTAGRAM);
  // It makes room for the buy bar, which also appears when a jump skips the buttons of the page. The page has to be complete first.
  await page.waitForTimeout(1500);
  await page.evaluate(() => window.scrollTo(0, 1800));
  const bar = page.locator("[data-bottom-bar]");
  await expect(bar).toBeVisible();
  await page.waitForTimeout(800);
  const [a, b] = [(await instagram.boundingBox())!, (await bar.boundingBox())!];
  expect(a.y + a.height).toBeLessThanOrEqual(b.y);
  await page.screenshot({ path: "test-results/phone-product.png" });

  await page.getByRole("button", { name: "Open menu" }).click();
  await expect(page.getByRole("link", { name: "Contact us", exact: true }).first()).toHaveAttribute("href", WHATSAPP);
  await page.goto("/faq");
  for (const link of await page.getByRole("link", { name: /^contact us$/i }).all()) {
    await expect(link).toHaveAttribute("href", WHATSAPP);
    await expect(link).toHaveAttribute("target", "_blank");
  }
  // Only the menu opens the contact page itself.
  await expect(page.locator('a[href="/contact"]:not(nav[aria-label="Primary"] a)')).toHaveCount(0);
  await page.goto("/contact");
  await expect(page.getByRole("link", { name: "Open WhatsApp" })).toHaveAttribute("href", WHATSAPP);
  await expect(page.locator("main form")).toHaveCount(0);
  await page.screenshot({ path: "test-results/phone-contact.png", fullPage: true });
  await page.goto("/login");
  await expect(page.getByRole("link", { name: "Help" })).toHaveAttribute("href", WHATSAPP);

  await buyTwo(page);
  await signIn(page, BUYER, "/checkout");
  await fillAddress(page);
  for (const [name, next] of [["1", "Continue to payment"], ["2", "Continue to review"], ["3", ""]] as const) {
    await page.waitForTimeout(600);
    await fits(page);
    await page.screenshot({ path: `test-results/phone-checkout-${name}.png`, fullPage: true });
    if (next) await page.getByRole("button", { name: next }).click();
  }
  await expect(page.getByRole("button", { name: /^Confirm/ })).toBeVisible();
});

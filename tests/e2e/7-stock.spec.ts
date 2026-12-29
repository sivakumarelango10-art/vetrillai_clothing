import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { BUYER, OWNER, direct, service, signIn, sql } from "./helpers";

/* Stock per size, on a product the other tests don't use. */
const ID = "vt-003";
type Doc = { id: string; content: { catalog: { products: { id: string; name: string; slug: string; sizes: string[]; variants: unknown[] }[] } } };
let before: Doc[] = [];
let name = "";
let slug = "";

const live = async () => Object.fromEntries((await sql<{ size: string; quantity: number }>("select v.size, i.quantity from product_variants v join product_inventory i on i.id = v.inventory_id where v.product_id = $1 and v.active", [ID])).map((r) => [r.size, r.quantity]));
const card = (page: Page) => page.getByRole("region", { name });
const box = (page: Page, size: string) => card(page).getByLabel(`Stock for ${name}, ${size}`, { exact: true });
const publish = async (page: Page) => {
  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await page.getByRole("button", { name: "Publish now" }).click();
};

test.describe.configure({ mode: "serial" });

test.beforeEach(() => sql("truncate private.rate_limits"));
test.beforeAll(async () => {
  before = await sql<Doc>("select id, content from cms_documents");
  const p = before[0].content.catalog.products.find((x) => x.id === ID)!;
  ({ name, slug } = p);
  expect(p.variants).toEqual([]);
  await sql("update product_inventory set quantity = 9 where id = $1", [ID]);
});
// Back to one number for all sizes, for the next run.
test.afterAll(async () => {
  for (const d of before) await sql("update cms_documents set content = $2 where id = $1", [d.id, JSON.stringify(d.content)]);
  await sql("delete from orders where id in (select order_id from order_items where product_id = $1)", [ID]);
  await sql("delete from product_variants where product_id = $1 and inventory_id <> $1", [ID]);
  await sql("delete from product_inventory where product_id = $1 and id <> $1", [ID]);
  await sql("update product_variants set active = true where product_id = $1", [ID]);
  await sql("delete from product_sizes where code = '32'");
});

test("one shared number becomes stock per size, with an own size, and goes live with the publish", async ({ page }) => {
  await signIn(page, OWNER);
  await page.goto("/admin/inventory");
  await page.getByPlaceholder(/Search by product/).fill(name);
  await expect(card(page).getByLabel(`Stock for ${name}, all sizes`, { exact: true })).toHaveValue("9");
  await card(page).getByRole("button", { name: "Set stock per size" }).click();
  await expect(card(page).getByText("Total: 9", { exact: true })).toBeVisible();
  await card(page).getByRole("button", { name: "Add size" }).click();
  await card(page).getByLabel("New size").fill("<x>");
  await card(page).getByLabel("New size").press("Enter");
  await expect(card(page).getByRole("alert")).toContainText("can't be a size");
  await card(page).getByLabel("New size").fill("32");
  await card(page).getByLabel("New size").press("Enter");
  await box(page, "32").fill("5");
  await expect(card(page).getByText("Total: 14", { exact: true })).toBeVisible();
  // Nothing has changed in the store yet.
  expect(Object.values(await live()).every((n) => n === 9)).toBe(true);
  await publish(page);
  await expect.poll(async () => (await live())["32"], { timeout: 20_000 }).toBe(5);
  expect(Object.values(await live()).reduce((a, b) => a + b, 0)).toBe(14);
  await expect(card(page).getByText("5 available")).toBeVisible();
});

test("a number is saved at once and never goes below 0", async ({ page }) => {
  await signIn(page, OWNER);
  await page.goto("/admin/inventory");
  await page.getByPlaceholder(/Search by product/).fill(name);
  await box(page, "M").fill("3");
  await box(page, "M").press("Enter");
  await expect(card(page).getByText(/Stock saved\. Total/)).toBeVisible();
  const less = card(page).getByRole("button", { name: `One less: Stock for ${name}, M`, exact: true });
  // Four quick clicks on 3 pieces: the button stops at 0.
  for (let i = 0; i < 3; i++) await less.click();
  await expect(less).toBeDisabled();
  await expect(box(page, "M")).toHaveValue("0");
  await expect.poll(async () => (await live()).M).toBe(0);
  await box(page, "S").fill("-7");
  await expect(box(page, "S")).toHaveValue("0");
  await box(page, "S").press("Escape");
  await box(page, "S").press("Enter");
  await expect.poll(async () => (await live()).S).toBe(0);
  await expect(card(page).getByText("Out of stock").first()).toBeVisible();
  // Clicks right before leaving the screen are kept.
  await card(page).getByRole("button", { name: `One more: Stock for ${name}, S`, exact: true }).click();
  await page.getByRole("link", { name: "Categories" }).first().click();
  await expect.poll(async () => (await live()).S).toBe(1);
});

test("leaving the screen while a slow save is running keeps the later clicks", async ({ page }) => {
  await signIn(page, OWNER);
  await page.goto("/admin/inventory");
  await page.getByPlaceholder(/Search by product/).fill(name);
  await box(page, "XL").fill("4");
  await box(page, "XL").press("Enter");
  await expect(card(page).getByText(/Stock saved\. Total/)).toBeVisible();
  let saves = 0;
  await page.route("**/admin/**", async (route) => {
    if (route.request().method() !== "POST" || !(route.request().postData() ?? "").includes(`${ID}:`)) return route.continue();
    const response = await route.fetch();
    if (!saves++) await new Promise((r) => setTimeout(r, 1500));
    await route.fulfill({ response });
  });
  const more = card(page).getByRole("button", { name: `One more: Stock for ${name}, XL`, exact: true });
  await more.click();
  await expect.poll(async () => (await live()).XL).toBe(5);
  await more.click();
  await page.getByRole("link", { name: "Categories" }).first().click();
  await expect.poll(async () => (await live()).XL).toBe(6);
});

test("an order that comes in during a save doesn't block the next change", async ({ page }) => {
  await signIn(page, OWNER);
  await page.goto("/admin/inventory");
  await page.getByPlaceholder(/Search by product/).fill(name);
  await expect(box(page, "XL")).toHaveValue("6");
  await page.route("**/admin/**", async (route) => {
    if (route.request().method() !== "POST" || !(route.request().postData() ?? "").includes(`${ID}:`)) return route.continue();
    const response = await route.fetch();
    // One piece is sold right after 7 was stored: back to the 6 the screen started with.
    await sql("update product_inventory i set quantity = 6 from product_variants v where v.inventory_id = i.id and v.product_id = $1 and v.size = 'XL' and v.active", [ID]);
    await route.fulfill({ response });
    await page.unroute("**/admin/**");
  });
  await box(page, "XL").fill("7");
  await box(page, "XL").press("Enter");
  await expect(box(page, "XL")).toHaveValue("6");
  await expect(card(page).getByText(/Stock saved\. Total/)).toBeVisible();
  await box(page, "XL").fill("9");
  await box(page, "XL").press("Enter");
  await expect.poll(async () => (await live()).XL).toBe(9);
});

test("a click right before typing doesn't wipe what is typed", async ({ page }) => {
  await signIn(page, OWNER);
  await page.goto("/admin/inventory");
  await page.getByPlaceholder(/Search by product/).fill(name);
  await expect(box(page, "XL")).toHaveValue("9");
  await card(page).getByRole("button", { name: `One more: Stock for ${name}, XL`, exact: true }).click();
  await box(page, "XL").fill("12");
  // Longer than the pause after which a click is saved.
  await page.waitForTimeout(2000);
  await expect(box(page, "XL")).toHaveValue("12");
  expect((await live()).XL).toBe(9);
  await box(page, "XL").press("Enter");
  await expect.poll(async () => (await live()).XL).toBe(12);
});

test("past the screen, the server and the database refuse a negative number as well", async ({ page }) => {
  await signIn(page, OWNER);
  await page.goto("/admin/inventory");
  await page.getByPlaceholder(/Search by product/).fill(name);
  const sent = page.waitForRequest((r) => r.method() === "POST" && (r.postData() ?? "").includes(`${ID}:`));
  await box(page, "L").fill("6");
  await box(page, "L").press("Enter");
  const request = await sent;
  await expect.poll(async () => (await live()).L).toBe(6);
  const [id] = JSON.parse(request.postData()!) as [string, number, number];
  const answer = await (await page.request.post("/admin/inventory", { headers: { "next-action": request.headers()["next-action"], "content-type": request.headers()["content-type"], accept: "text/x-component" }, data: JSON.stringify([id, -5, 6]) })).text();
  expect(answer).toContain('"ok":false');
  expect((await service().rpc("set_inventory", { p_id: id, p_quantity: -5, p_expected: 6, p_actor: null, p_actor_label: "test" })).error?.message).toContain("quantity_check");
  expect((await (await direct(BUYER)).from("product_inventory").update({ quantity: 99 }).eq("id", id)).error).not.toBeNull();
  expect((await live()).L).toBe(6);
});

test("customers can't pick or order a size without pieces, and the last piece sells once", async ({ page }) => {
  await sql("update product_inventory i set quantity = case v.size when 'M' then 0 when '32' then 1 else 4 end from product_variants v where v.inventory_id = i.id and v.active and v.product_id = $1", [ID]);
  // Written past the app, so its stock cache has to hear of it.
  await signIn(page, OWNER);
  await page.goto("/admin/inventory");
  await page.getByPlaceholder(/Search by product/).fill(name);
  await expect(box(page, "L")).toHaveValue("4");
  await card(page).getByRole("button", { name: `One more: Stock for ${name}, L`, exact: true }).click();
  await expect.poll(async () => (await live()).L).toBe(5);

  await page.goto(`/product/${slug}`);
  await expect(page.getByRole("button", { name: "Size M (unavailable)" }).first()).toBeDisabled();
  await expect(page.getByRole("button", { name: "Size 32", exact: true }).first()).toBeEnabled();

  const [{ id: buyer }] = await sql<{ id: string }>("select id from public.profiles where email = $1", [BUYER]);
  const [{ color, price }] = await sql<{ color: string; price: string }>("select v.color, coalesce(p.sale_price, p.price) price from product_variants v join products p on p.id = v.product_id where v.product_id = $1 and v.size = '32' and v.active", [ID]);
  const order = (size: string) =>
    service().rpc("create_order", {
      p_user: buyer, p_key: randomUUID(), p_items: [{ productId: ID, size, color, quantity: 1 }], p_coupon: "", p_delivery: "standard", p_payment: "razorpay", p_expected_total: Number(price),
      p_contact: { name: "Test", email: BUYER, phone: "9876543210" }, p_address: { line1: "12 Temple Street", city: "Chennai", state: "Tamil Nadu", pincode: "600004" },
    });
  expect((await order("M")).data).toMatchObject({ ok: false });
  const both = await Promise.all([order("32"), order("32")]);
  expect(both.map((r) => r.data?.ok).sort()).toEqual([false, true]);
  expect(await live()).toMatchObject({ M: 0, 32: 0, L: 5 });
});

test("the dashboard names the sizes that run low, and Inventory shows every product on one page", async ({ page }) => {
  await signIn(page, OWNER);
  await page.goto("/admin");
  const row = page.getByRole("listitem").filter({ hasText: name });
  await expect(row.getByText("Out: M, 32", { exact: true })).toBeVisible();
  await page.goto("/admin/inventory");
  const shown = before[0].content.catalog.products.length;
  expect(shown).toBeGreaterThan(12);
  await expect(page.getByRole("region").filter({ has: page.getByText(/^Total: /) })).toHaveCount(shown);
  await page.getByLabel("Stock level").selectOption("low");
  await expect(card(page)).toBeVisible();
});

test("the product editor shows the same sizes and removes one", async ({ page }) => {
  await signIn(page, OWNER);
  await page.goto(`/admin/products/${ID}`);
  await expect(page.getByLabel("Stock for L", { exact: true })).toHaveValue("5");
  await page.getByLabel("Stock for L", { exact: true }).fill("2");
  await page.getByLabel("Stock for L", { exact: true }).press("Enter");
  await expect(page.getByText(/Stock saved\. Total/)).toBeVisible();
  expect((await live()).L).toBe(2);
  await page.getByRole("button", { name: "Remove size L", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Remove size" }).click();
  await expect(page.getByLabel("Stock for L", { exact: true })).toHaveCount(0);
  await publish(page);
  await expect.poll(async () => "L" in (await live()), { timeout: 20_000 }).toBe(false);
});

test("the product list shows the sizes added up, and never an older number while it is read again", async ({ page }) => {
  const sizes = Object.keys(await live());
  await sql("update product_inventory set quantity = 20 where product_id = $1 and id <> product_id", [ID]);
  await signIn(page, OWNER);
  // Hold the answers of the server, as on a slow connection.
  let release = () => {};
  const held = new Promise<void>((done) => (release = done));
  await page.route("**/api/admin/stock", async (route) => {
    await held;
    await route.continue();
  });
  await page.goto("/admin/products");
  const cell = page.getByRole("row", { name: new RegExp(name) }).locator('td[data-label="Stock"]');
  // The live numbers come with the page, so they are there before any further answer.
  await expect(cell).toHaveText(String(20 * sizes.length));
  await sql("update product_inventory set quantity = 21 where product_id = $1 and id <> product_id", [ID]);
  release();
  await expect(cell).toHaveText(String(21 * sizes.length));
});

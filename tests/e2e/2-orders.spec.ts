import { createHmac, randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { BUYER, OWNER, PRODUCT, direct, service, signIn, sql } from "./helpers";

const stock = async () => (await sql<{ quantity: number }>("select quantity from public.product_inventory where id = $1", [PRODUCT.id]))[0].quantity;
const address = { fullName: "Test Buyer", phone: "9876543210", line1: "12 Temple Street", line2: "", city: "Chennai", state: "Tamil Nadu", pincode: "600004" };

async function addToBag(page: Page) {
  await page.goto(`/product/${PRODUCT.slug}`);
  await page.getByRole("button", { name: "Size M", exact: true }).first().click();
  await page.getByRole("button", { name: /add to (bag|cart)/i }).first().click();
  await expect(page.getByText("Added to your bag").first()).toBeVisible();
}

test("a cash order: checkout, live admin notice, confirmation, live customer update", async ({ browser }) => {
  const before = await stock();
  const staff = await (await browser.newContext()).newPage();
  await signIn(staff, OWNER);
  await staff.goto("/admin/orders");
  await expect(staff.getByText("No orders yet")).toBeVisible();
  // Give the private channel time to join.
  await staff.waitForTimeout(4000);

  const page = await (await browser.newContext()).newPage();
  await addToBag(page);
  await page.goto("/checkout");
  await expect(page).toHaveURL(/\/login\?next=%2Fcheckout/);
  await signIn(page, BUYER, "/checkout");
  await expect(page).toHaveURL(/\/checkout$/);
  await page.getByLabel("Full name").fill(address.fullName);
  await page.getByLabel(/phone|mobile/i).first().fill(address.phone);
  await page.locator('[name="line1"]').fill(address.line1);
  await page.locator('[name="city"]').fill(address.city);
  await page.locator('[name="state"]').selectOption(address.state);
  await page.locator('[name="pincode"]').fill(address.pincode);
  await page.getByText("Cash on Delivery").first().click();
  const place = page.getByRole("button", { name: /place order|pay|order/i }).last();
  await expect(place).toBeEnabled();
  await page.screenshot({ path: "test-results/checkout.png", fullPage: true });
  await place.click();
  await expect(page).toHaveURL(/\/account\/orders\/[0-9a-f-]{36}/, { timeout: 20_000 });
  await expect(page.getByText("Order received").first()).toBeVisible();

  const [order] = await sql<{ id: string; number: string; total: string }>("select id, number, total from public.orders");
  expect(await stock()).toBe(before - 1);
  // Without reloading, the administrator sees it.
  await expect(staff.getByText(`New order ${order.number}`)).toBeVisible();
  await expect(staff.getByRole("button", { name: order.number })).toBeVisible();
  await staff.getByRole("button", { name: order.number }).click();
  await staff.getByRole("button", { name: "Confirm order" }).click();
  await staff.getByRole("button", { name: "Confirm order" }).last().click();
  await expect(staff.getByRole("button", { name: "Start preparing" })).toBeVisible();
  await staff.screenshot({ path: "test-results/admin-order.png" });
  // And the customer sees the new status without reloading.
  await expect(page.getByText("Confirmed").first()).toBeVisible();

  // Cancelling puts the piece back.
  await staff.getByRole("button", { name: "Cancel order" }).click();
  await staff.getByRole("button", { name: "Cancel order" }).last().click();
  await expect(staff.getByRole("dialog").getByText("Cancelled").first()).toBeVisible();
  expect(await stock()).toBe(before);
});

test("the server decides the price, and a customer can't open someone else's order", async ({ page }) => {
  const [{ id: buyer }] = await sql<{ id: string }>("select id from public.profiles where email = $1", [BUYER]);
  const db = service();
  const order = { p_user: buyer, p_key: randomUUID(), p_items: [{ productId: PRODUCT.id, size: "M", color: "Default", quantity: 1, price: 1 }], p_coupon: "", p_delivery: "standard", p_payment: "razorpay", p_contact: { name: "Test", email: BUYER, phone: address.phone }, p_address: address };
  const [{ color }] = await sql<{ color: string }>("select color from public.product_variants where product_id = $1 and size = 'M' and active limit 1", [PRODUCT.id]);
  order.p_items[0].color = color;
  expect((await db.rpc("create_order", { ...order, p_expected_total: 1 })).data).toMatchObject({ ok: false });
  const made = await db.rpc("create_order", { ...order, p_expected_total: PRODUCT.price });
  expect(made.data).toMatchObject({ ok: true });
  const id = made.data.id as string;

  await signIn(page, OWNER);
  // Even an administrator uses the admin panel for other people's orders.
  await page.goto(`/account/orders/${id}`);
  await expect(page.getByText(address.line1)).toHaveCount(0);

  // The payment window closed, but Razorpay's webhook still arrives, twice.
  await db.rpc("attach_provider_order", { p_order: id, p_provider_order_id: "order_e2e" });
  const send = (secret: string, amount = PRODUCT.price * 100, event = `evt_${id}`) => {
    const body = JSON.stringify({ event: "payment.captured", payload: { payment: { entity: { id: "pay_e2e", order_id: "order_e2e", amount, currency: "INR", status: "captured", method: "upi" } } } });
    return page.request.post("/api/webhooks/razorpay", { data: body, headers: { "content-type": "application/json", "x-razorpay-event-id": event, "x-razorpay-signature": createHmac("sha256", secret).update(body).digest("hex") } });
  };
  expect((await send("wrong")).status()).toBe(401);
  const count = await stock();
  expect(await (await send("local-hook")).json()).toEqual({ outcome: "confirmed" });
  expect((await (await send("local-hook")).json()).outcome).not.toBe("confirmed");
  expect(await sql("select status, payment_status from public.orders where id = $1", [id])).toEqual([{ status: "confirmed", payment_status: "paid" }]);
  expect(await stock()).toBe(count);

  const other = await direct();
  expect((await other.from("orders").select("*").eq("id", id)).data ?? []).toHaveLength(0);
});

test("two shoppers can't both buy the last piece", async () => {
  await sql("update public.product_inventory set quantity = 1 where id = $1", [PRODUCT.id]);
  const users = await sql<{ id: string }>("select id from public.profiles where role = 'user' order by email limit 2");
  const [{ color }] = await sql<{ color: string }>("select color from public.product_variants where product_id = $1 and size = 'M' and active limit 1", [PRODUCT.id]);
  const buy = (user: string) =>
    service().rpc("create_order", { p_user: user, p_key: randomUUID(), p_items: [{ productId: PRODUCT.id, size: "M", color, quantity: 1 }], p_coupon: "", p_delivery: "standard", p_payment: "razorpay", p_contact: { name: "Test", email: BUYER, phone: address.phone }, p_address: address, p_expected_total: PRODUCT.price });
  const results = await Promise.all(users.map((u) => buy(u.id)));
  expect(results.filter((r) => r.data?.ok)).toHaveLength(1);
  expect(await stock()).toBe(0);
  await sql("update public.product_inventory set quantity = 20 where id = $1", [PRODUCT.id]);
});

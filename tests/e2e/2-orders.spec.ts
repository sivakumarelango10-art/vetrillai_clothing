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

// More sign-ins than one person may try in ten minutes.
test.beforeEach(() => sql("truncate private.rate_limits"));

test("a cash order: checkout, live admin notice, every step to the delivery, live customer updates", async ({ browser }) => {
  test.setTimeout(120_000);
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
  await page.route("**/api/pincode/*", (route) => route.fulfill({ json: { place: { district: address.city, state: address.state } } }));
  await page.getByLabel("Full name").fill(address.fullName);
  await page.getByLabel(/phone|mobile/i).first().fill(address.phone);
  await page.locator('[name="line1"]').fill(address.line1);
  await page.locator('[name="city"]').fill(address.city);
  await page.locator('[name="state"]').selectOption(address.state);
  await page.locator('[name="pincode"]').fill(address.pincode);
  await page.getByRole("button", { name: "Continue to payment" }).click();
  await page.getByRole("radio", { name: /Cash on Delivery/ }).click();
  await page.getByRole("button", { name: "Continue to review" }).click();
  const place = page.getByRole("button", { name: /^Confirm order/ });
  await expect(place).toBeEnabled();
  await page.screenshot({ path: "test-results/checkout.png", fullPage: true });
  await place.click();
  await expect(page).toHaveURL(/\/account\/orders\/[0-9a-f-]{36}/, { timeout: 20_000 });
  const progress = page.getByRole("list", { name: "Order progress" });
  await expect(progress.getByRole("listitem")).toHaveCount(5);
  await expect(progress.locator("[aria-current=step]")).toContainText("Order placed");
  await expect(page.getByText(/ready for the delivery/)).toBeVisible();

  const [order] = await sql<{ id: string; number: string; total: string }>("select id, number, total from public.orders");
  expect(await stock()).toBe(before - 1);
  // Without reloading, the administrator sees it.
  await expect(staff.getByText(`New order ${order.number}`)).toBeVisible();
  await expect(staff.getByRole("button", { name: order.number })).toBeVisible();
  await staff.getByRole("button", { name: order.number }).click();
  await staff.getByRole("button", { name: "Confirm order" }).click();
  await staff.getByRole("button", { name: "Confirm order" }).last().click();
  await expect(staff.getByRole("button", { name: "Start processing" })).toBeVisible();
  // And the customer sees the new status without reloading.
  await expect(progress.locator("[aria-current=step]")).toContainText("Confirmed");
  // Going back or skipping a step isn't possible, not even past the screen.
  const jump = (from: string, to: string) => service().rpc("set_order_status", { p_order: order.id, p_from: from, p_to: to, p_note: "x", p_restock: false, p_actor: null, p_actor_label: "test" });
  expect((await jump("confirmed", "delivered")).data).toBe("not_allowed");
  expect((await jump("confirmed", "pending")).data).toBe("not_allowed");

  const step = async (name: string) => {
    await staff.getByRole("button", { name, exact: true }).click();
    await staff.getByRole("button", { name, exact: true }).last().click();
  };
  await step("Start processing");
  await expect(progress.locator("[aria-current=step]")).toContainText("Processing");

  // The shipment: a wrong link is refused, the right one reaches the customer.
  const parcel = staff.getByRole("form", { name: "Shipment and tracking" });
  await parcel.getByLabel("Courier service").fill("Test Courier");
  await parcel.getByLabel("Tracking number").fill("TC-1001");
  await parcel.getByLabel("Tracking website").fill("http://courier.example/TC-1001");
  await parcel.getByRole("button", { name: "Save tracking information" }).click();
  await expect(parcel.getByRole("alert")).toContainText("https://");
  await parcel.getByLabel("Tracking website").fill("https://courier.example/TC-1001");
  await step("Mark as dispatched");
  await expect(progress.locator("[aria-current=step]")).toContainText("Dispatched");
  const shipment = page.getByRole("region", { name: "Shipment" });
  await expect(shipment).toContainText("Test Courier");
  await expect(shipment).toContainText("TC-1001");
  await expect(shipment.getByRole("link", { name: "Track your parcel" })).toHaveAttribute("href", "https://courier.example/TC-1001");
  // Changed later, on its own.
  await parcel.getByLabel("Tracking number").fill("TC-1002");
  await parcel.getByRole("button", { name: "Save tracking information" }).click();
  await expect(shipment).toContainText("TC-1002");

  // Delivered isn't paid: the cash is recorded separately.
  await step("Mark as delivered");
  await expect(progress.getByRole("listitem").last()).toContainText("Delivered");
  const payment = async () => (await sql<{ s: string }>("select payment_status s from public.orders where id = $1", [order.id]))[0].s;
  expect(await payment()).toBe("pending");
  await staff.getByRole("button", { name: "Mark cash collected" }).click();
  await staff.getByRole("button", { name: /was collected$/ }).click();
  await expect.poll(payment).toBe("paid");
  await expect(page.getByText("Paid", { exact: true }).first()).toBeVisible();
  await staff.screenshot({ path: "test-results/admin-order.png" });
  await page.screenshot({ path: "test-results/customer-order.png", fullPage: true });
  expect((await jump("delivered", "processing")).data).toBe("not_allowed");
  expect((await jump("delivered", "cancelled")).data).toBe("not_allowed");
  expect(await stock()).toBe(before - 1);

  // Every step is in the customer's notifications, once.
  await page.goto("/account/notifications");
  for (const title of ["Order placed", "Order confirmed", "Order in progress", "Order dispatched", "Order delivered", "Payment received"]) await expect(page.getByText(title, { exact: true })).toHaveCount(1);
});

test("cancelling needs a reason, puts the piece back once, and the customer sees why", async ({ browser }) => {
  const before = await stock();
  const [{ id: buyer }] = await sql<{ id: string }>("select id from public.profiles where email = $1", [BUYER]);
  const [{ color }] = await sql<{ color: string }>("select color from public.product_variants where product_id = $1 and size = 'M' and active limit 1", [PRODUCT.id]);
  const make = async (pay: string) => {
    const quote = PRODUCT.price;
    const args = { p_user: buyer, p_key: randomUUID(), p_items: [{ productId: PRODUCT.id, size: "M", color, quantity: 2 }], p_coupon: "", p_delivery: "standard", p_payment: pay, p_contact: { name: "Test", email: BUYER, phone: address.phone }, p_address: address };
    const first = await service().rpc("create_order", { ...args, p_expected_total: quote });
    return first.data.ok ? first.data : (await service().rpc("create_order", { ...args, p_expected_total: first.data.total })).data;
  };
  const made = await make("cod");
  expect(made).toMatchObject({ ok: true });
  expect(await stock()).toBe(before - 2);

  const staff = await (await browser.newContext()).newPage();
  await signIn(staff, OWNER);
  await staff.goto(`/admin/orders?open=${made.id}`);
  await staff.getByRole("button", { name: "Cancel order" }).click();
  await staff.getByRole("button", { name: "Cancel order" }).last().click();
  await expect(staff.getByRole("alert").filter({ hasText: "Enter why" })).toBeVisible();
  expect(await stock()).toBe(before - 2);
  await staff.getByLabel(/Reason for cancelling/).fill("The fabric had a fault");
  await staff.getByRole("button", { name: "Cancel order" }).last().click();
  await expect(staff.getByRole("dialog").getByText("The fabric had a fault").first()).toBeVisible();
  await expect.poll(stock).toBe(before);
  // A second administrator, or a repeated request, changes nothing.
  const again = await service().rpc("set_order_status", { p_order: made.id, p_from: "cancelled", p_to: "cancelled", p_note: "x", p_restock: true, p_actor: null, p_actor_label: "test" });
  expect(again.data).toBe("not_allowed");
  const late = await service().rpc("set_order_status", { p_order: made.id, p_from: "pending", p_to: "confirmed", p_note: "", p_restock: false, p_actor: null, p_actor_label: "test" });
  expect(late.data).toBe("stale");
  expect(await stock()).toBe(before);

  const page = await (await browser.newContext()).newPage();
  await signIn(page, BUYER);
  await page.goto(`/account/orders/${made.id}`);
  await expect(page.getByRole("region", { name: "Cancellation" })).toContainText("The fabric had a fault");
  const steps = page.getByRole("list", { name: "Order progress" }).getByRole("listitem");
  await expect(steps).toHaveCount(2);
  await expect(steps.last()).toContainText("Cancelled");
  await page.screenshot({ path: "test-results/customer-cancelled.png", fullPage: true });
  await page.goto("/account/orders");
  await page.getByRole("button", { name: "cancelled" }).click();
  await expect(page.getByRole("link", { name: new RegExp(made.number) })).toBeVisible();

  // The customer's own cancellation, with a reason.
  const own = await make("cod");
  await page.goto(`/account/orders/${own.id}`);
  await page.getByRole("button", { name: /cancel/i }).first().click();
  await page.getByLabel(/Why are you cancelling/).fill("Ordered the wrong size");
  await page.getByRole("dialog").getByRole("button", { name: /cancel/i }).last().click();
  await expect(page.getByRole("region", { name: "Cancellation" })).toContainText("Ordered the wrong size");
  expect(await stock()).toBe(before);
});

test("an online payment that fails, then succeeds, then is refunded, step by step", async ({ browser, request }) => {
  test.setTimeout(90_000);
  const before = await stock();
  const [{ id: buyer }] = await sql<{ id: string }>("select id from public.profiles where email = $1", [BUYER]);
  const [{ color }] = await sql<{ color: string }>("select color from public.product_variants where product_id = $1 and size = 'M' and active limit 1", [PRODUCT.id]);
  const made = (await service().rpc("create_order", { p_user: buyer, p_key: randomUUID(), p_items: [{ productId: PRODUCT.id, size: "M", color, quantity: 1 }], p_coupon: "", p_delivery: "standard", p_payment: "razorpay", p_contact: { name: "Test", email: BUYER, phone: address.phone }, p_address: address, p_expected_total: PRODUCT.price })).data;
  expect(made).toMatchObject({ ok: true });
  await service().rpc("attach_provider_order", { p_order: made.id, p_provider_order_id: "order_flow" });
  let n = 0;
  const hook = async (event: string, pay: object, refund?: object, id = `evt_flow_${n++}`) => {
    const entity = { order_id: "order_flow", amount: PRODUCT.price * 100, currency: "INR", method: "upi", ...pay };
    const body = JSON.stringify({ event, payload: { payment: { entity }, ...(refund && { refund: { entity: { amount: PRODUCT.price * 100, ...refund } } }) } });
    const res = await request.post("/api/webhooks/razorpay", { data: body, headers: { "content-type": "application/json", "x-razorpay-event-id": id, "x-razorpay-signature": createHmac("sha256", "local-hook").update(body).digest("hex") } });
    return (await res.json()).outcome as string;
  };
  const state = async () => (await sql("select status, payment_status from public.orders where id = $1", [made.id]))[0];

  const page = await (await browser.newContext()).newPage();
  await signIn(page, BUYER);
  await page.goto(`/account/orders/${made.id}`);
  await expect(page.getByText("Awaiting payment").first()).toBeVisible();
  // Give the private channel time to join.
  await page.waitForTimeout(4000);

  // A failed try isn't a payment, and the order can still be paid.
  expect(await hook("payment.failed", { id: "pay_flow_1", status: "failed", error_description: "Declined by the bank" })).toBe("failed");
  expect(await state()).toEqual({ status: "pending", payment_status: "failed" });
  await expect(page.getByText(/last payment didn.t go through/)).toBeVisible();
  await expect(page.getByRole("button", { name: /^Try again/ })).toBeVisible();
  expect(await stock()).toBe(before - 1);

  // The second try succeeds; the same event twice changes nothing, and neither does the late failure of the first.
  expect(await hook("payment.captured", { id: "pay_flow_2", status: "captured" }, undefined, "evt_paid")).toBe("confirmed");
  expect(await hook("payment.captured", { id: "pay_flow_2", status: "captured" }, undefined, "evt_paid")).not.toBe("confirmed");
  await hook("payment.failed", { id: "pay_flow_1", status: "failed" });
  expect(await state()).toEqual({ status: "confirmed", payment_status: "paid" });
  await expect(page.getByRole("list", { name: "Order progress" }).locator("[aria-current=step]")).toContainText("Confirmed");
  expect(await sql("select count(*)::int n from public.orders where user_id = $1 and payment_method = 'razorpay' and id = $2", [buyer, made.id])).toEqual([{ n: 1 }]);

  const staff = await (await browser.newContext()).newPage();
  await signIn(staff, OWNER);
  await staff.goto(`/admin/orders?open=${made.id}`);
  const dialog = staff.getByRole("dialog");
  for (const text of ["order_flow", "pay_flow_2", "Declined by the bank"]) await expect(dialog.getByText(text).first()).toBeVisible();
  await staff.getByRole("button", { name: "Cancel order" }).click();
  await staff.getByLabel(/Reason for cancelling/).fill("Out of fabric");
  await staff.getByRole("button", { name: "Cancel order" }).last().click();
  await expect.poll(state).toEqual({ status: "cancelled", payment_status: "refund_due" });
  expect(await stock()).toBe(before);
  await expect(page.getByText(/Your payment will be refunded/)).toBeVisible();

  // Started isn't completed.
  expect(await hook("refund.created", { id: "pay_flow_2", status: "captured" }, { id: "rfnd_flow", status: "pending" })).toBe("refund_started");
  expect(await state()).toMatchObject({ payment_status: "refund_due" });
  await expect(page.getByText("Refund on its way").first()).toBeVisible();
  await expect(dialog.getByText(/once Razorpay confirms it/)).toBeVisible();
  expect(await hook("refund.processed", { id: "pay_flow_2", status: "refunded" }, { id: "rfnd_flow", status: "processed" })).toBe("refunded");
  await hook("refund.processed", { id: "pay_flow_2", status: "refunded" }, { id: "rfnd_flow", status: "processed" });
  expect(await state()).toMatchObject({ payment_status: "refunded" });
  await expect(page.getByText(/Reference rfnd_flow/)).toBeVisible();
  await dialog.screenshot({ path: "test-results/admin-refund.png" });
  expect(await stock()).toBe(before);

  await page.goto("/account/notifications");
  const mine = page.getByRole("listitem").filter({ hasText: made.number });
  for (const title of ["Payment failed", "Payment received", "Order cancelled", "Refund started", "Refund completed"]) await expect(mine.filter({ hasText: title })).toHaveCount(1);
});

test("the orders screen counts, searches and filters", async ({ page }) => {
  await signIn(page, OWNER);
  await page.goto("/admin/orders");
  const [{ n, cod, cancelled }] = await sql<{ n: number; cod: number; cancelled: number }>("select count(*)::int n, count(*) filter (where payment_method = 'cod')::int cod, count(*) filter (where status = 'cancelled')::int cancelled from public.orders");
  await expect(page.getByRole("button", { name: `Total orders ${n}` })).toBeVisible();
  const rows = page.locator("tbody tr");
  await expect(rows).toHaveCount(n);
  await page.getByRole("button", { name: `COD orders ${cod}` }).click();
  await expect(rows).toHaveCount(cod);
  await page.getByRole("button", { name: "Clear filters" }).click();
  await page.getByRole("button", { name: new RegExp(`^Cancelled ?${cancelled}$`) }).click();
  await expect(rows).toHaveCount(cancelled);
  await page.getByRole("button", { name: "Clear filters" }).click();
  const [{ number }] = await sql<{ number: string }>("select number from public.orders order by created_at limit 1");
  await page.getByPlaceholder(/Search by order/).fill(number);
  await expect(rows).toHaveCount(1);
  await page.getByRole("button", { name: "Clear filters" }).click();
  await page.getByLabel("To date").fill("2020-01-01");
  await expect(page.getByText("No orders match")).toBeVisible();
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

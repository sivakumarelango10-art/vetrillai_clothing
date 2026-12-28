import { expect, test } from "@playwright/test";
import { BUYER, OTHER, OWNER, PRODUCT, signIn, sql } from "./helpers";

test("publishing changes the live store, for people already on the page too", async ({ browser }) => {
  const shopper = await (await browser.newContext()).newPage();
  await shopper.goto(`/product/${PRODUCT.slug}`);
  await shopper.waitForTimeout(4000);

  const admin = await (await browser.newContext()).newPage();
  await signIn(admin, OWNER);
  await admin.goto(`/admin/products/${PRODUCT.id}`);
  const name = admin.getByLabel("Name", { exact: true });
  await name.fill("Renamed Silk Set");
  await admin.getByRole("button", { name: "Publish", exact: true }).click();
  await admin.getByRole("button", { name: "Publish now" }).click();
  await expect(admin.getByText("Your changes are live on the storefront.")).toBeVisible();
  await expect(shopper.getByRole("heading", { level: 1, name: "Renamed Silk Set" })).toBeVisible({ timeout: 20_000 });

  await admin.waitForTimeout(500);
  await name.fill(PRODUCT.name);
  await admin.getByRole("button", { name: "Publish", exact: true }).click();
  await admin.getByRole("button", { name: "Publish now" }).click();
  await expect(shopper.getByRole("heading", { level: 1, name: PRODUCT.name })).toBeVisible({ timeout: 20_000 });
});

test("stock changes apply at once", async ({ page }) => {
  await signIn(page, OWNER);
  await page.goto("/admin/inventory");
  const box = page.getByLabel(`Stock for ${PRODUCT.name}, all sizes`, { exact: true });
  await box.fill("0");
  await box.press("Enter");
  await expect(page.getByText(/Stock saved\. Total/)).toBeVisible();
  await page.goto(`/product/${PRODUCT.slug}`);
  await expect(page.getByRole("button", { name: /waitlist|notify me/i }).first()).toBeVisible();
  await page.goto("/admin/inventory");
  await box.fill("20");
  await box.press("Enter");
  await expect(page.getByText(/Stock saved\. Total/)).toBeVisible();
  expect(await sql("select quantity from public.product_inventory where id = $1", [PRODUCT.id])).toEqual([{ quantity: 20 }]);
});

test("suspending a customer shuts them out at once", async ({ browser }) => {
  const customer = await (await browser.newContext()).newPage();
  await signIn(customer, BUYER);
  const admin = await (await browser.newContext()).newPage();
  await signIn(admin, OWNER);
  await admin.goto("/admin/customers");
  await admin.getByPlaceholder(/Search by name/).fill(BUYER);
  await admin.getByRole("button", { name: new RegExp(BUYER) }).click();
  await admin.getByRole("button", { name: "Suspend account" }).click();
  await admin.getByRole("button", { name: "Suspend account" }).click();
  await expect(admin.getByRole("button", { name: "Reactivate account" })).toBeVisible();
  await customer.goto("/account/orders");
  await expect(customer).toHaveURL(/\/login/);
  await admin.getByRole("button", { name: "Reactivate account" }).click();
  await admin.getByRole("button", { name: "Reactivate account" }).click();
  await expect(admin.getByRole("button", { name: "Suspend account" })).toBeVisible();
  await customer.goto("/account/orders");
  await expect(customer).toHaveURL(/\/account\/orders/);
});

test("reviews wait for approval; messages reach the admin", async ({ browser }) => {
  const page = await (await browser.newContext()).newPage();
  await signIn(page, BUYER);
  await page.goto(`/product/${PRODUCT.slug}`);
  await page.getByRole("button", { name: "Write a review" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: /4/ }).or(dialog.getByRole("radio", { name: /4/ })).first().click();
  await dialog.locator('[name="title"]').fill("Lovely fabric");
  await dialog.locator('[name="body"]').fill("Soft, well stitched, and the fit is true to size.");
  await dialog.locator('[name="author"]').fill("Test B.");
  await dialog.locator('button[type="submit"]').click();
  await expect(page.getByText("Thank you for your review")).toBeVisible();
  await page.reload();
  await expect(page.getByText("Lovely fabric")).toHaveCount(0);

  await page.goto("/contact");
  await page.locator('[name="name"]').fill("Test Buyer");
  await page.locator('main [name="email"]').first().fill(OTHER);
  const topic = page.locator('select[name="topic"]');
  if (await topic.count()) await topic.selectOption({ index: 1 });
  await page.locator('[name="message"]').fill("When will the blue one be back in stock?");
  await page.locator("form", { has: page.locator('[name="message"]') }).locator('button[type="submit"]').click();
  await expect.poll(async () => (await sql("select 1 from public.contact_messages where email = $1", [OTHER])).length).toBeGreaterThan(0);

  const admin = await (await browser.newContext()).newPage();
  await signIn(admin, OWNER);
  await admin.goto("/admin/reviews");
  await admin.getByRole("button", { name: "Approve" }).first().click();
  await expect(admin.getByText("Review is on the product page")).toBeVisible();
  await page.goto(`/product/${PRODUCT.slug}`);
  await expect(page.getByText("Lovely fabric").first()).toBeVisible();
  await admin.goto("/admin/messages");
  await expect(admin.getByText("When will the blue one").first()).toBeVisible();
});

import { expect, test } from "@playwright/test";
import { BUYER, OWNER, PRODUCT, signIn, sql } from "./helpers";

// More sign-ins than one person may try in ten minutes.
test.beforeEach(() => sql("truncate private.rate_limits"));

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

test("reviews wait for approval", async ({ browser }) => {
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

  const admin = await (await browser.newContext()).newPage();
  await signIn(admin, OWNER);
  await admin.goto("/admin/reviews");
  await admin.getByRole("button", { name: "Approve" }).first().click();
  await expect(admin.getByText("Review is on the product page")).toBeVisible();
  await page.goto(`/product/${PRODUCT.slug}`);
  await expect(page.getByText("Lovely fabric").first()).toBeVisible();
});

test("products, categories and collections are managed in one place, and removed screens are gone", async ({ page }) => {
  // The database may still list sections from before.
  await sql("insert into public.admin_sections (section, hidden) values ('categories', true), ('messages', true) on conflict (section) do update set hidden = true");
  try {
    await signIn(page, OWNER);
    const menu = page.getByRole("navigation").first();
    await expect(menu.getByRole("link", { name: "Products" })).toBeVisible();
    for (const gone of ["Categories", "Collections", "Messages"]) await expect(menu.getByRole("link", { name: gone, exact: true })).toHaveCount(0);
    for (const path of ["/admin/categories", "/admin/collections", "/admin/messages"]) {
      await page.goto(path);
      await expect(page.getByRole("heading", { name: /not found/i }).first(), path).toBeVisible();
    }
    expect((await page.request.post("/api/admin/inbox", { data: null })).status()).toBe(404);

    await page.goto("/admin/products");
    const tabs = page.getByRole("navigation", { name: "Products" });
    await tabs.getByRole("link", { name: "Categories" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Categories" })).toBeVisible();
    await tabs.getByRole("link", { name: "Collections" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Collections" })).toBeVisible();
    await tabs.getByRole("link", { name: "All products" }).click();

    // A new product with a new category and collection, without leaving the product.
    await page.getByRole("button", { name: "Add product" }).click();
    await page.getByLabel("Product name").fill("One Place Dress");
    await page.getByLabel(/Price/).fill("1500");
    await page.getByRole("button", { name: "Add a category" }).click();
    await page.getByRole("dialog").getByLabel("Name").fill("Festive wear");
    await page.getByRole("dialog").getByRole("button", { name: "Add category" }).click();
    await expect(page.locator("main select[required], [role=dialog] select[required]").first()).toHaveValue("festive-wear");
    await expect(page.getByLabel("Product name")).toHaveValue("One Place Dress");
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(page).toHaveURL(/\/admin\/products\/prd_/);
    for (const part of ["Details", "Photos", "Price", "More information", "Organise", "Merchandising & badges"]) await expect(page.getByRole("heading", { name: new RegExp(part) }).first(), part).toBeVisible();
    await expect(page.getByLabel("Category", { exact: true }).filter({ visible: true })).toHaveValue("festive-wear");
    await page.getByRole("button", { name: "Add a collection" }).click();
    await page.getByRole("dialog").getByLabel("Name").fill("Wedding guests");
    await page.getByRole("dialog").getByRole("button", { name: "Add collection" }).click();
    await expect(page.getByRole("checkbox", { name: /Wedding guests/ })).toBeChecked();
    for (const badge of ["New arrival", "Bestseller", "Trending"]) await expect(page.getByRole("switch", { name: badge })).toBeVisible();
    await page.screenshot({ path: "test-results/product-editor.png", fullPage: true });
    await page.getByRole("button", { name: "Save draft" }).click();
    await expect(page.getByText("Draft saved", { exact: true })).toBeVisible();
    const [{ draft }] = await sql<{ draft: { products: { name: string; category: string; id: string }[]; collections: { slug: string; visible: boolean; productIds: string[] }[] } }>("select content->'catalog' as draft from public.cms_documents where content #> '{catalog,collections}' @> '[{\"slug\":\"wedding-guests\"}]'");
    const made = draft.products.find((p) => p.name === "One Place Dress")!;
    expect(made.category).toBe("festive-wear");
    expect(draft.collections.find((c) => c.slug === "wedding-guests")).toMatchObject({ visible: false, productIds: [made.id] });
  } finally {
    await sql("update public.admin_sections set hidden = false");
    await page.getByRole("button", { name: /discard/i }).first().click().catch(() => null);
    await page.getByRole("dialog").getByRole("button", { name: /discard/i }).click().catch(() => null);
    await page.waitForTimeout(1500);
  }
});

test("Settings shows the Instagram follower count and says that no account is connected", async ({ page }) => {
  await signIn(page, OWNER);
  await page.goto("/admin/settings/store");
  await expect(page.getByLabel("Instagram link")).toBeVisible();
  const panel = page.locator("section").filter({ has: page.getByRole("heading", { name: "Instagram followers" }) });
  await expect(panel).toContainText("16,400");
  await expect(panel.getByText("Not connected")).toBeVisible();
  await expect(panel.getByText("Never")).toBeVisible();
  await expect(panel.getByRole("button", { name: "Sync now" })).toBeDisabled();
});

test("newsletter addresses are exported from Customers, and Inventory names who is waiting", async ({ page }) => {
  await sql("insert into public.newsletter_subscribers (email) values ('reader@example.com') on conflict do nothing");
  await sql("insert into public.restock_requests (user_id, product_id) select id, $2 from public.profiles where email = $1 on conflict do nothing", [BUYER, PRODUCT.id]);
  try {
    await signIn(page, OWNER);
    await page.goto("/admin/customers");
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: /Newsletter emails \(\d+\)/ }).click();
    expect((await download).suggestedFilename()).toBe("newsletter.csv");
    await page.goto("/admin/inventory");
    await page.getByLabel("Stock level").selectOption("waiting");
    await expect(page.getByText("1 customer waiting")).toHaveCount(1);
    await expect(page.getByText(PRODUCT.name).first()).toBeVisible();
  } finally {
    await sql("delete from public.restock_requests");
    await sql("delete from public.newsletter_subscribers where email = 'reader@example.com'");
  }
});

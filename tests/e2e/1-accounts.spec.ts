import { expect, test } from "@playwright/test";
import { BUYER, OTHER, OWNER, PASSWORD, direct, field, fillSignIn, formReady, mailLink, signIn, sql } from "./helpers";

test("signed-out visitors are sent to the one login page and back", async ({ page }) => {
  for (const path of ["/admin", "/admin/orders", "/account", "/checkout"]) {
    await page.goto(path);
    await expect(page).toHaveURL(new RegExp(`/login\\?next=${encodeURIComponent(path)}$`));
  }
  await page.goto("/admin/login");
  await expect(page).toHaveURL(/\/login/);
});

test("registering needs a confirmed email, and the configured owner becomes the first administrator", async ({ page }) => {
  await page.goto("/register");
  await page.getByLabel("Full name").fill("Store Owner");
  await page.getByLabel("Email address").fill(OWNER);
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByLabel("Confirm password").fill(PASSWORD);
  const terms = page.getByRole("checkbox");
  if (await terms.count()) await terms.first().check();
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("heading", { name: "Check your inbox" })).toBeVisible();
  expect(await sql("select 1 from public.profiles where role = 'admin'")).toHaveLength(0);

  await page.goto(await mailLink(OWNER));
  await expect(page).toHaveURL(/\/admin$/);
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
  expect(await sql("select email from public.profiles where role = 'admin'")).toEqual([{ email: OWNER }]);
  expect(await sql("select 1 from public.audit_logs where action = 'admin.bootstrap' and actor_id = (select id from public.profiles where email = $1)", [OWNER])).toHaveLength(1);
});

test("a customer signs in, stays signed in, and never reaches the admin panel", async ({ page }) => {
  await signIn(page, BUYER, "/admin/orders");
  await expect(page).toHaveURL(/localhost:3006\/$/);
  await page.goto("/account");
  await page.reload();
  await expect(page).toHaveURL(/\/account$/);
  expect((await page.goto("/admin/customers"))?.status()).toBe(403);
  await expect(page.getByRole("heading", { name: "Access restricted" })).toBeVisible();
  expect((await page.request.post("/api/cms/media", { multipart: { file: { name: "a.png", mimeType: "image/png", buffer: Buffer.from("x") } } })).status()).toBe(403);
  await page.goto("/account");
  await page.getByRole("button", { name: /sign out/i }).first().click();
  await expect(page).not.toHaveURL(/\/account/);
  await page.goto("/account");
  await expect(page).toHaveURL(/\/login/);
});

test("a customer who signs in or registers starts on the homepage", async ({ page }) => {
  await page.goto("/");
  await page.locator("header").getByRole("link", { name: "Account" }).click();
  await expect(page).toHaveURL(/\/login\?next=%2Faccount$/);
  await fillSignIn(page, BUYER);
  await expect(page).toHaveURL(/localhost:3006\/$/);
  // The same button now opens the account, and the sign-in page has nothing left to ask.
  await page.locator("header").getByRole("link", { name: "Account" }).click();
  await expect(page).toHaveURL(/\/account$/);
  await page.goto("/login");
  await expect(page).toHaveURL(/localhost:3006\/$/);
});

test("an administrator who uses the store's account icon gets the admin panel", async ({ page }) => {
  await signIn(page, OWNER, "/account");
  await expect(page).toHaveURL(/\/admin$/);
  await page.goto("/login?next=/account");
  await expect(page).toHaveURL(/\/admin$/);
  await page.goto("/");
  await page.locator("header").getByRole("link", { name: "Account" }).click();
  await expect(page).toHaveURL(/\/admin$/);
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
});

test("a wrong password doesn't say whether the account exists, and links can't leave the site", async ({ page }) => {
  const messages: string[] = [];
  for (const email of [BUYER, "nobody@example.com"]) {
    await page.goto("/login?next=https://evil.example");
    await page.getByLabel("Email address").fill(email);
    await page.getByLabel("Password", { exact: true }).fill("Wrong-pass-1");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    const alert = page.locator("form").getByRole("alert").filter({ hasText: /./ }).first();
    await expect(alert).toBeVisible();
    messages.push(await alert.innerText());
  }
  expect(messages[0]).toBe(messages[1]);
  await signIn(page, BUYER, "https://evil.example");
  await expect(page).toHaveURL(/localhost:3006\/$/);
});

test("password reset by email", async ({ page }) => {
  // On the way to paying: the new password leads back to the checkout.
  await page.goto("/login?next=/checkout");
  await page.getByRole("link", { name: "Forgot password?" }).click();
  await expect(page).toHaveURL(/\/forgot-password\?next=%2Fcheckout$/);
  await formReady(page);
  await field(page, "Email address").fill(OTHER);
  await page.getByRole("button", { name: "Send reset link" }).click();
  await expect(page.getByRole("heading", { name: "Check your inbox" })).toBeVisible();
  await page.goto(await mailLink(OTHER));
  await expect(page).toHaveURL(/\/reset-password/);
  await page.getByLabel("New password", { exact: true }).fill(`${PASSWORD}x`);
  await page.getByLabel("Confirm new password").fill(`${PASSWORD}x`);
  await page.getByRole("button", { name: "Update password" }).click();
  await expect(page).toHaveURL(/\/checkout$/);
});

test("the database itself refuses customers", async () => {
  const buyer = await direct(BUYER);
  const { data: me } = await buyer.from("profiles").select("id, role");
  // The role sent as sign-up metadata was ignored, and only the own profile is visible.
  expect(me).toHaveLength(1);
  expect(me![0].role).toBe("user");
  await buyer.from("profiles").update({ role: "admin" }).eq("id", me![0].id);
  expect(await sql("select role from public.profiles where id = $1", [me![0].id])).toEqual([{ role: "user" }]);
  for (const table of ["audit_logs", "coupons", "payment_events", "contact_messages", "cms_documents", "product_inventory"]) expect((await buyer.from(table).select("*").limit(1)).data ?? [], table).toHaveLength(0);
  for (const [fn, args] of [["bootstrap_admin", { p_user: me![0].id, p_email: BUYER }], ["admin_dashboard", {}], ["set_inventory", { p_id: "vt-000", p_quantity: 1, p_expected: 1, p_actor: me![0].id, p_actor_label: "x" }], ["confirm_payment", { p_provider_order_id: "x", p_provider_payment_id: "x", p_amount: 1, p_currency: "INR", p_method: "" }]] as const) {
    expect((await buyer.rpc(fn, args)).error, fn).not.toBeNull();
  }
  const anon = await direct();
  expect((await anon.from("orders").select("*")).data ?? []).toHaveLength(0);
  expect((await anon.from("profiles").select("*")).data ?? []).toHaveLength(0);
});

test("submitting before the page's scripts arrive never puts personal details in the address", async ({ page }) => {
  await page.route("**/_next/static/chunks/*.js", () => {}); // a connection that stalls
  for (const path of ["/login", "/register", "/forgot-password"]) {
    await page.goto(path, { waitUntil: "commit" });
    const form = page.locator('main form:has(input[name="email"])').first();
    await expect(form).toBeAttached();
    await form.locator('input[name="email"]').evaluate((i: HTMLInputElement) => (i.value = "private@example.com"));
    await Promise.all([page.waitForNavigation({ waitUntil: "commit" }), form.evaluate((f: HTMLFormElement) => f.submit())]);
    expect(page.url(), path).not.toContain("private");
  }
});

test("repeated wrong passwords are stopped, without locking the owner out elsewhere", async ({ browser }) => {
  const stranger = await (await browser.newContext({ extraHTTPHeaders: { "x-real-ip": "203.0.113.9" } })).newPage();
  await stranger.goto("/login");
  await formReady(stranger);
  await stranger.getByLabel("Email address").fill(OWNER);
  await stranger.getByLabel("Password", { exact: true }).fill("Wrong-pass-1");
  const alert = stranger.locator("form").getByRole("alert").filter({ hasText: /Too many attempts/ });
  for (let i = 0; i < 12 && !(await alert.count()); i++) {
    const answered = stranger.waitForResponse((r) => r.request().method() === "POST");
    await stranger.getByRole("button", { name: "Sign in", exact: true }).click();
    await answered;
    await stranger.waitForTimeout(200);
  }
  await expect(alert).toBeVisible();
  const owner = await (await browser.newContext({ extraHTTPHeaders: { "x-real-ip": "203.0.113.10" } })).newPage();
  await signIn(owner, OWNER);
  await expect(owner).toHaveURL(/\/admin/);
});

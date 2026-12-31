import { expect, test, type APIResponse, type Page } from "@playwright/test";
import { BUYER, OWNER, PRODUCT, direct, formReady, signIn, sql } from "./helpers";

const ADMIN_URLS = ["/admin", "/admin/orders", "/admin/customers", "/admin/analytics", "/admin/settings/errors", "/admin/website/media", "/admin/does-not-exist", "/admin/export.png", "/api/preview?path=/"];
/** Words that only the admin panel holds. */
const INTERNAL = /Admin panel|Dashboard|Error log|Revenue|Inventory|\/admin\/(orders|customers|products)/;

const apiError = async (res: APIResponse, status: number, code: string) => {
  expect(res.status()).toBe(status);
  expect(await res.json()).toEqual({ success: false, error: { code, message: expect.any(String), status, requestId: expect.any(String) } });
};
const png = { name: "a.png", mimeType: "image/png", buffer: Buffer.from("x") };

test.beforeAll(() => sql("truncate private.rate_limits"));

test("visitors who aren't signed in get the sign-in page or a 401, never admin content", async ({ request }) => {
  for (const url of ADMIN_URLS) {
    const res = await request.get(url, { maxRedirects: 0 });
    expect(res.status(), url).toBe(307);
    expect(res.headers().location, url).toMatch(/\/login\?next=/);
    expect(await res.text(), url).not.toMatch(INTERNAL);
  }
  await apiError(await request.post("/api/cms/media", { multipart: { files: png } }), 401, "UNAUTHENTICATED");
});

test("customers get a real 403 for every admin address, with nothing of the admin panel in it", async ({ page }) => {
  await signIn(page, BUYER);
  for (const url of ADMIN_URLS) {
    const res = await page.request.get(url, { maxRedirects: 0 });
    expect(res.status(), url).toBe(403);
    expect(await res.text(), url).not.toMatch(INTERNAL);
    // What the router asks for when a link is clicked.
    const rsc = await page.request.get(url, { maxRedirects: 0, headers: { RSC: "1" } });
    expect(rsc.status(), `${url} (router)`).not.toBe(200);
    expect(await rsc.text(), `${url} (router)`).not.toMatch(INTERNAL);
  }
  await apiError(await page.request.post("/api/cms/media", { multipart: { files: png } }), 403, "ACCESS_DENIED");

  await page.goto("/account");
  await page.goto("/admin/orders");
  await expect(page.getByRole("heading", { level: 1, name: "Access restricted" })).toBeVisible();
  await expect(page.getByText("You don't have permission to access this page.")).toBeVisible();
  await page.getByRole("button", { name: "Return to previous page" }).click();
  await expect(page).toHaveURL(/\/account$/);
});

test("the Instagram sync answers only the schedule and administrators, and its record nobody", async ({ page, request }) => {
  await apiError(await request.get("/api/cron/instagram"), 401, "UNAUTHENTICATED");
  await apiError(await request.get("/api/cron/instagram", { headers: { authorization: "Bearer undefined" } }), 401, "UNAUTHENTICATED");
  await signIn(page, BUYER);
  await apiError(await page.request.post("/api/admin/instagram", { data: "null", headers: { "content-type": "application/json" } }), 403, "ACCESS_DENIED");
  for (const email of [undefined, BUYER, OWNER]) {
    const db = await direct(email);
    expect((await db.from("instagram_sync").select("*")).error?.code, `${email} reads`).toBe("42501");
    expect((await db.from("instagram_sync").update({ follower_count: 1 }).eq("id", true)).error?.code, `${email} writes`).toBe("42501");
    expect((await db.rpc("claim_instagram_sync", { p_gap: 0 })).error, `${email} syncs`).not.toBeNull();
  }
});

test("no page of the store mentions the admin panel to a customer or visitor", async ({ page }) => {
  const look = async (paths: string[]) => {
    for (const path of paths) {
      await page.goto(path);
      await page.waitForLoadState("load");
      expect(await page.locator('a[href^="/admin"]').count(), path).toBe(0);
      expect(await page.content(), path).not.toMatch(/Admin panel|\/admin\//);
    }
  };
  await look(["/", "/shop", "/login", "/contact"]);
  await signIn(page, BUYER);
  await look(["/", "/account", "/account/settings", "/cart"]);
});

/** Records the admin's own requests (what the screens read, and the actions) and sends them again as somebody else. */
test("admin requests replayed by a customer or a visitor are refused", async ({ browser }) => {
  const admin = await (await browser.newContext()).newPage();
  const calls: { url: string; action: string; type: string; body: string }[] = [];
  admin.on("request", (r) => {
    const action = r.headers()["next-action"];
    if (action || r.url().includes("/api/admin/")) calls.push({ url: r.url(), action: action ?? "", type: r.headers()["content-type"] ?? "", body: r.postData() ?? "" });
  });
  await signIn(admin, OWNER);
  for (const path of ["/admin", "/admin/orders", "/admin/customers", "/admin/settings/errors", "/admin/website/media", "/admin/website/versions"]) {
    await admin.goto(path);
    await admin.waitForTimeout(1200);
  }
  await admin.goto(`/admin/products/${PRODUCT.id}`);
  await admin.getByLabel("Name", { exact: true }).fill(`${PRODUCT.name} `);
  await admin.getByRole("button", { name: "Save draft" }).click();
  await expect(admin.getByText("Draft saved", { exact: true })).toBeVisible();
  const reads = [...new Map(calls.filter((c) => !c.action).map((c) => [c.url, c])).values()];
  const unique = [...new Map(calls.filter((c) => c.action && c.url.includes("/admin")).map((c) => [c.action, c])).values()];
  expect(reads.map((c) => c.url.split("/").pop()).sort()).toEqual(["customers", "dashboard", "errors", "history", "media", "orderStats", "orders", "sections", "stock", "subscribers"]);
  expect(unique.length).toBeGreaterThan(0);

  const customer = await (await browser.newContext()).newPage();
  await signIn(customer, BUYER);
  const visitor = await (await browser.newContext()).newPage();
  for (const [who, page] of [["customer", customer], ["visitor", visitor]] as [string, Page][]) {
    for (const c of reads) {
      const res = await page.request.post(c.url, { headers: { "content-type": c.type }, data: c.body });
      expect(res.status(), `${who} ${c.url}`).toBe(who === "customer" ? 403 : 401);
      expect(Object.keys(await res.json()), `${who} ${c.url}`).toEqual(["success", "error"]);
    }
    for (const c of unique) {
      // Through the admin address the proxy stops it; through a public page the action itself must.
      for (const url of [c.url, "/"]) {
        const res = await page.request.post(url, { headers: { "next-action": c.action, "content-type": c.type, accept: "text/x-component" }, data: c.body, maxRedirects: 0 });
        const text = await res.text();
        expect(text, `${who} ${url}`).not.toMatch(/"ok":true/);
        expect(text, `${who} ${url}`).not.toContain(OWNER);
      }
    }
  }
});

test("a suspended administrator loses access at once", async ({ page }) => {
  await signIn(page, OWNER);
  await sql("update public.profiles set account_status = 'suspended' where email = $1", [OWNER]);
  try {
    expect((await page.request.get("/admin", { maxRedirects: 0 })).status()).toBe(403);
    expect((await page.request.post("/api/cms/media", { multipart: { files: png } })).status()).toBe(401);
  } finally {
    await sql("update public.profiles set account_status = 'active' where email = $1", [OWNER]);
  }
});

test("the error log can be read by administrators only, also past our server", async () => {
  await sql("select public.log_error('api', 500, 'INTERNAL_ERROR', '/test', 'test entry', 'e2eref01')");
  for (const who of [undefined, BUYER]) {
    const db = await direct(who);
    expect((await db.from("error_log").select("*")).data ?? []).toHaveLength(0);
    expect((await db.rpc("log_error", { p_source: "x", p_status: 500, p_code: "x", p_route: "x", p_message: "x", p_request_id: "x" })).error).not.toBeNull();
  }
});

test("API errors have one shape", async ({ page, request }) => {
  await apiError(await request.get("/api/nothing-here"), 404, "NOT_FOUND");
  await apiError(await request.get("/api/media/nothing.png"), 404, "NOT_FOUND");
  for (const [method, url] of [["GET", "/api/cms/media"], ["GET", "/api/webhooks/razorpay"]]) await apiError(await request.fetch(url, { method }), 405, "METHOD_NOT_ALLOWED");
  await apiError(await request.post("/api/webhooks/razorpay", { data: {} }), 401, "INVALID_SIGNATURE");
  await signIn(page, OWNER);
  await apiError(await page.request.post("/api/cms/media", { multipart: { files: { name: "a.png", mimeType: "image/png", buffer: Buffer.from("not an image") }, category: "other" } }), 415, "UNSUPPORTED_MEDIA_TYPE");
});

test("unknown pages answer 404 with a way back", async ({ page }) => {
  for (const path of ["/nothing-here", "/product/nothing-here", "/collections/nothing-here", "/p/nothing-here"]) {
    const res = await page.goto(path);
    // Addresses inside a known section start streaming before the lookup, so Next.js marks them "noindex" instead.
    if (path === "/nothing-here") expect(res?.status(), path).toBe(404);
    else await expect(page.locator('meta[name="robots"][content*="noindex"]').first(), path).toBeAttached();
    await expect(page.getByRole("heading", { level: 1, name: "Page not found" }), path).toBeVisible();
    await expect(page.getByRole("button", { name: "Go back" }), path).toBeVisible();
  }
});

test("a lost connection keeps what was typed and says what to do", async ({ page, context }) => {
  await signIn(page, BUYER);
  await page.goto("/account");
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  const form = page.getByRole("dialog");
  await form.getByLabel("Full name").fill("Test Person");
  await context.setOffline(true);
  await expect(page.getByText(/You're offline\. Some things/)).toBeVisible();
  await form.getByRole("button", { name: /save/i }).click();
  await expect(page.getByText(/You're offline\. Check/)).toBeVisible();
  await expect(form.getByLabel("Full name")).toHaveValue("Test Person");
  await context.setOffline(false);
  await expect(page.getByText(/You're offline\. Some things/)).toBeHidden();
});

test("an ended session offers to sign in again", async ({ page, context }) => {
  await signIn(page, BUYER, "/account/settings");
  await formReady(page);
  await context.clearCookies();
  await page.getByRole("switch").first().click();
  await expect(page.getByText("Please sign in to continue.")).toBeVisible();
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(/\/login\?next=%2Faccount/);
});

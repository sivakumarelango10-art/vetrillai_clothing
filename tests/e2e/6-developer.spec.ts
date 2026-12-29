import { expect, test, type Browser, type Page } from "@playwright/test";
import { BUYER, DEVELOPER, OWNER, PRODUCT, direct, signIn, sql } from "./helpers";

const WEBSITE = ["homepage", "pages", "header", "footer", "design", "media", "preview", "versions"];
const LABELS = ["Homepage builder", "Page builder", "Header & navigation", "Footer editor", "Design settings", "Media library", "Live preview", "Version history"];
const hideOnly = async (sections: string[]) => {
  await sql("update public.admin_sections set hidden = false");
  await sql("insert into public.admin_sections (section, hidden) select unnest($1::text[]), true on conflict (section) do update set hidden = true", [sections]);
};
const website = WEBSITE.map((s) => `website/${s}`);
const open = async (browser: Browser, email: string) => {
  const page = await (await browser.newContext()).newPage();
  await signIn(page, email);
  return page;
};
const menu = (page: Page) => page.getByRole("navigation", { name: "Admin" });
/** The start of the name: the developer's menu adds "Hidden from administrators". */
const named = (label: string) => new RegExp(`^${label}`);
const draft = async () => (await sql("select content from public.cms_documents where id = 'draft'"))[0]?.content;

test.beforeAll(() => sql("truncate private.rate_limits"));
test.beforeEach(() => hideOnly(website));
test.afterAll(() => sql("update public.admin_sections set hidden = false"));

test("administrators don't get the website sections; the developer does", async ({ browser }) => {
  const admin = await open(browser, OWNER);
  await admin.goto("/admin");
  await expect(menu(admin).getByRole("link", { name: "Orders" })).toBeVisible();
  for (const label of LABELS) await expect(menu(admin).getByRole("link", { name: named(label) }), label).toHaveCount(0);
  await expect(admin.getByText("Website management")).toHaveCount(0);
  await expect(admin.getByText("Section visibility")).toHaveCount(0);
  await expect(admin.locator('a[href^="/admin/website"]')).toHaveCount(0);
  // Decided on the server: the message is in the first HTML already, and the screen isn't.
  const editor = /Homepage builder<|Section settings|Header settings|Design settings<|Upload files|All pages/;
  for (const s of WEBSITE) {
    const html = await (await admin.request.get(`/admin/website/${s}`)).text();
    expect(html, s).toContain("This section is turned off</h1>");
    expect(html, s).not.toMatch(editor);
  }
  await admin.goto("/admin/website/homepage");
  await expect(admin.getByRole("heading", { name: "This section is turned off" })).toBeVisible();
  const res = await admin.goto("/admin/developer");
  expect(res?.status()).toBe(403);
  await expect(admin.getByRole("heading", { name: "Access restricted" })).toBeVisible();

  const dev = await open(browser, DEVELOPER);
  await expect(dev).toHaveURL(/\/admin$/);
  for (const label of LABELS) await expect(menu(dev).getByRole("link", { name: named(label) }), label).toBeVisible();
  for (const s of WEBSITE) expect(await (await dev.request.get(`/admin/website/${s}`)).text(), s).not.toContain("This section is turned off</h1>");
});

test("the developer's switches change an open admin panel at once, without a reload", async ({ browser }) => {
  const admin = await open(browser, OWNER);
  await admin.goto("/admin/orders");
  await expect(admin.getByRole("heading", { level: 1, name: "Orders" })).toBeVisible();
  await admin.evaluate(() => ((window as unknown as { kept: boolean }).kept = true));
  await admin.waitForTimeout(5000);

  const dev = await open(browser, DEVELOPER);
  await menu(dev).getByRole("link", { name: "Section visibility" }).click();
  await expect(dev.getByRole("heading", { level: 1, name: "Section visibility" })).toBeVisible();
  expect(await dev.getByRole("switch").count()).toBe(30);
  await expect(dev.getByText("Always shown")).toHaveCount(4);
  await dev.getByRole("switch", { name: "Show Homepage builder to administrators" }).click();
  await expect(dev.getByText("Homepage builder shown to administrators")).toBeVisible();
  await expect(menu(admin).getByRole("link", { name: "Homepage builder" })).toBeVisible({ timeout: 6000 });
  // The screen that is open goes too, and comes back.
  await dev.getByRole("switch", { name: "Show Orders to administrators" }).click();
  await expect(admin.getByRole("heading", { name: "This section is turned off" })).toBeVisible({ timeout: 6000 });
  await expect(menu(admin).getByRole("link", { name: "Orders" })).toHaveCount(0);
  await dev.getByRole("switch", { name: "Show Orders to administrators" }).click();
  await expect(admin.getByRole("heading", { level: 1, name: "Orders" })).toBeVisible({ timeout: 6000 });
  // Quick clicks: the switch never falls back to its old position in between, so each click does what it shows.
  const orders = dev.getByRole("switch", { name: "Show Orders to administrators" });
  // Slow answers, so that the live event asks again while the first request is still on its way.
  await dev.route(/\/admin\/(developer|sections)$/, async (route) => {
    if (route.request().method() === "POST") await new Promise((r) => setTimeout(r, 700));
    await route.continue();
  });
  for (const on of [false, true, false, true]) {
    await orders.click();
    await expect(orders).toBeChecked({ checked: on });
    await expect(dev.getByText(`Orders ${on ? "shown to" : "hidden from"} administrators`).first()).toBeVisible();
    for (let i = 0; i < 25; i++) {
      expect(await orders.getAttribute("aria-checked"), `step ${i}`).toBe(String(on));
      await dev.waitForTimeout(100);
    }
  }
  await dev.unrouteAll({ behavior: "wait" });
  // From the address of a hidden section straight to the section.
  await admin.goto("/admin/website/footer");
  await expect(admin.getByRole("heading", { name: "This section is turned off" })).toBeVisible();
  await admin.waitForTimeout(5000);
  await dev.getByRole("button", { name: "Hide all of Website management" }).click();
  await expect(dev.getByText("Website management hidden from administrators")).toBeVisible();
  await dev.getByRole("button", { name: "Show all of Website management" }).click();
  await expect(admin.getByRole("heading", { name: "Footer", exact: false }).first()).toBeVisible({ timeout: 8000 });
  for (const label of LABELS) await expect(menu(admin).getByRole("link", { name: named(label) }), label).toBeVisible();
  const log = await sql("select action, detail from public.audit_logs where resource_type = 'admin_section' order by id desc limit 1");
  expect(log).toEqual([{ action: "admin.sections.show", detail: website.join(", ") }]);
});

test("an administrator can't use or change what is hidden by calling the server directly", async ({ browser }) => {
  await sql("update public.admin_sections set hidden = false");
  const admin = await open(browser, OWNER);
  const calls: { action: string; type: string; body: string }[] = [];
  admin.on("request", (r) => {
    const action = r.headers()["next-action"];
    if (action) calls.push({ action, type: r.headers()["content-type"] ?? "", body: r.postData() ?? "" });
  });
  const replay = async (c: (typeof calls)[number], url = "/admin", page = admin) => (await page.request.post(url, { headers: { "next-action": c.action, "content-type": c.type, accept: "text/x-component" }, data: c.body })).text();

  const before = await draft();
  await admin.goto("/admin/orders");
  await expect(admin.getByRole("button", { name: "Export CSV" })).toBeVisible();
  await admin.waitForTimeout(800);
  // Reading the orders, and exporting them.
  const read = () => admin.request.post("/api/admin/orders", { data: { status: "all", payment: "all", page: 1 } });
  expect((await read()).status()).toBe(200);
  await admin.getByRole("button", { name: "Export CSV" }).click();
  await expect.poll(() => calls.some((c) => c.body.includes("payment"))).toBe(true);
  const exported = calls.find((c) => c.body.includes("payment"))!;
  expect(await replay(exported)).toContain('"ok":true');
  await hideOnly([...website, "orders"]);
  const refusedRead = await read();
  expect(refusedRead.status()).toBe(403);
  expect(await refusedRead.text()).toContain("This section is turned off");
  const refused = await replay(exported);
  expect(refused).not.toContain('"ok":true');
  expect(refused).toContain("This section is turned off");

  // A price change on Products saves; a footer smuggled into the same request does not.
  await admin.goto(`/admin/products/${PRODUCT.id}`);
  calls.length = 0;
  const name = admin.getByLabel("Name", { exact: true });
  await name.fill("Smuggled Name");
  await admin.getByRole("button", { name: "Save draft" }).click();
  await expect(admin.getByText("Draft saved", { exact: true })).toBeVisible();
  const save = calls.find((c) => c.body.includes("Smuggled Name"))!;
  const [content, revision] = JSON.parse(save.body) as [{ footer: { copyright: string }; catalog: { products: { name: string }[] } }, number];
  content.footer.copyright = "Changed behind the developer's back";
  content.catalog.products[0].name = PRODUCT.name;
  const answer = await replay({ ...save, body: JSON.stringify([content, revision + 1]) });
  expect(answer).toContain('"ok":true');
  const after = await draft();
  expect(after.catalog.products[0].name).toBe(PRODUCT.name);
  expect(after.footer.copyright).not.toContain("behind");
  if (before) expect(after.footer).toEqual(before.footer);

  // The developer's switch itself, replayed by the administrator and by a customer.
  const dev = await open(browser, DEVELOPER);
  const devCalls: typeof calls = [];
  dev.on("request", (r) => r.headers()["next-action"] && r.postData()?.includes("website/footer") && devCalls.push({ action: r.headers()["next-action"], type: r.headers()["content-type"] ?? "", body: r.postData()! }));
  await dev.goto("/admin/developer");
  await dev.getByRole("switch", { name: "Show Footer editor to administrators" }).click();
  await expect(dev.getByText("Footer editor shown to administrators")).toBeVisible();
  await hideOnly(website);
  const buyer = await open(browser, BUYER);
  for (const page of [admin, buyer]) for (const url of ["/admin", "/admin/developer", "/"]) expect(await replay(devCalls[0], url, page), url).not.toContain('"ok":true');
  expect(await sql("select hidden from public.admin_sections where section = 'website/footer'")).toEqual([{ hidden: true }]);
  // The same request from the developer does work, so it was refused for who sent it.
  expect(await replay(devCalls[0], "/admin/developer", dev)).toContain('"ok":true');
});

test("past our server, nobody can change sections or become a developer", async () => {
  for (const who of [undefined, BUYER, OWNER, DEVELOPER]) {
    const db = await direct(who);
    expect((await db.from("admin_sections").update({ hidden: false }).eq("section", "website/footer").select()).data ?? []).toHaveLength(0);
    expect((await db.from("admin_sections").insert({ section: "orders", hidden: true })).error).not.toBeNull();
    expect((await db.rpc("set_admin_sections", { p_sections: ["website/footer"], p_hidden: false, p_actor: "00000000-0000-0000-0000-000000000000" })).error).not.toBeNull();
    if (who) expect((await db.from("profiles").update({ role: "developer" }).eq("email", who).select()).data ?? []).toHaveLength(0);
    expect(((await db.from("admin_sections").select("*")).data ?? []).length > 0, String(who)).toBe(who === OWNER || who === DEVELOPER);
  }
  expect(await sql("select email, role from public.profiles where email = any($1) order by email", [[BUYER, DEVELOPER, OWNER]])).toEqual([
    { email: BUYER, role: "user" },
    { email: DEVELOPER, role: "developer" },
    { email: OWNER, role: "admin" },
  ]);
  const [{ id }] = await sql("select id from public.profiles where email = $1", [OWNER]);
  await expect(sql("select public.set_admin_sections(array['orders'], true, $1)", [id])).rejects.toThrow(/Only a developer/);
  const [{ id: dev }] = await sql("select id from public.profiles where email = $1", [DEVELOPER]);
  for (const locked of ["dashboard", "analytics", "products", "customers"]) await expect(sql("select public.set_admin_sections(array[$2], true, $1)", [dev, locked]), locked).rejects.toThrow(/check constraint/);
});

import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import sharp from "sharp";
import { DEVELOPER, OWNER, service, signIn, sql } from "./helpers";

/* Photos: uploading, the ready-made sizes, and that a deleted photo is really gone. */

const PRODUCT = { id: "vt-004", path: "/admin/products/vt-004" };

/** Every photo differs, the way a phone makes them: large. */
const photo = async (name: string, hue: number) => ({
  name: `${name}.jpg`,
  mimeType: "image/jpeg",
  buffer: await sharp({ create: { width: 3024, height: 4032, channels: 3, background: { r: hue, g: 120, b: 90 }, noise: { type: "gaussian", mean: 128, sigma: 25 } } }).jpeg({ quality: 88 }).toBuffer(),
});
const rows = () => sql<{ id: string; path: string; url: string; name: string }>("select id, path, url, name from public.cms_media order by created_at");
const stored = async (folder: string) => (await service().storage.from("media").list(folder)).data?.map((f) => f.name).sort() ?? [];
const folderOf = (path: string) => path.slice(0, path.lastIndexOf("/"));
const photos = (page: Page) => page.getByRole("textbox", { name: /^Description of photo/ });
const SIX = ["1080.webp", "256.webp", "480.webp", "750.webp", "96.webp", "full.webp"];

async function open(page: Page) {
  await page.goto(PRODUCT.path);
  await expect(page.getByRole("heading", { name: "Photos" })).toBeVisible();
}
async function choose(page: Page, files: Awaited<ReturnType<typeof photo>>[]) {
  await page.getByLabel("Upload photos: choose from this device").setInputFiles(files);
}
async function save(page: Page) {
  await page.getByRole("button", { name: "Save draft" }).click();
  await expect(page.getByText("Draft saved", { exact: true }).first()).toBeVisible();
}
async function publish(page: Page) {
  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await page.getByRole("button", { name: "Publish now" }).click();
  await expect(page.getByText("Your changes are live on the storefront.").first()).toBeVisible({ timeout: 20_000 });
}

test.beforeEach(async () => {
  await sql("truncate private.rate_limits");
});

test("a photo taken out before saving leaves nothing behind, in storage or in the database", async ({ page }) => {
  await signIn(page, OWNER);
  await open(page);
  const had = await photos(page).count();
  const known = (await rows()).length;
  // There is no library to choose from any more.
  await expect(page.getByRole("button", { name: /library/i })).toHaveCount(0);

  await choose(page, [await photo("first", 200), await photo("second", 60)]);
  await expect(photos(page)).toHaveCount(had + 2);
  const added = (await rows()).slice(known);
  expect(added.map((r) => r.name).sort()).toEqual(["first", "second"]);
  for (const r of added) expect(await stored(folderOf(r.path))).toEqual(SIX);
  // In the order they were chosen, whichever arrived first.
  const shown = await page.locator("main li img").evaluateAll((all) => all.map((i) => (i as HTMLImageElement).currentSrc || (i as HTMLImageElement).src));
  const at = (name: string) => shown.findIndex((s) => s.includes(folderOf(added.find((r) => r.name === name)!.path)));
  expect(at("first")).toBeGreaterThan(-1);
  expect(at("second")).toBeGreaterThan(at("first"));

  await page.getByRole("button", { name: `Remove photo ${had + 2}` }).click();
  await page.getByRole("button", { name: `Remove photo ${had + 1}` }).click();
  await expect(photos(page)).toHaveCount(had);
  await expect.poll(async () => (await rows()).length).toBe(known);
  for (const r of added) expect(await stored(folderOf(r.path))).toEqual([]);
});

test("a live photo is deleted when its removal is published, unless an order shows it", async ({ page, browser }) => {
  test.setTimeout(120_000);
  await signIn(page, OWNER);
  await open(page);
  const had = await photos(page).count();
  const known = (await rows()).length;
  await choose(page, [await photo("kept", 20), await photo("deleted", 230)]);
  await expect(photos(page)).toHaveCount(had + 2);
  await publish(page);
  const added = (await rows()).slice(known);
  const [kept, gone] = ["kept", "deleted"].map((n) => added.find((r) => r.name === n)!);

  // The store shows the small ready-made files, which browsers may keep.
  const shop = await browser.newContext();
  const visitor = await shop.newPage();
  const [{ slug }] = await sql<{ slug: string }>("select slug from public.products where id = $1", [PRODUCT.id]);
  const seen: string[] = [];
  visitor.on("response", (r) => r.url().includes(folderOf(gone.path)) && seen.push(`${r.status()} ${r.headers()["cache-control"]}`));
  await visitor.goto(`/product/${slug}`);
  await expect.poll(() => seen.length).toBeGreaterThan(0);
  for (const s of seen) expect(s).toMatch(/^200 .*max-age=31536000/);

  // Somebody bought the product while the first photo was its picture.
  const order = randomUUID();
  await sql("insert into public.orders select (jsonb_populate_record(null::public.orders, to_jsonb(o) || jsonb_build_object('id', $1::text, 'number', 'PHOTO-1', 'idempotency_key', $1::text))).* from public.orders o limit 1", [order]);
  await sql("insert into public.order_items (order_id, product_id, variant_id, inventory_id, name, slug, sku, image, size, color, unit_price, quantity) values ($1, $2, '', $2, 'Photo test', 'photo-test', '', $3, 'M', '', 1, 1)", [order, PRODUCT.id, kept.url]);
  try {
    // Taking them out and saving the draft changes nothing yet: the live store still shows them.
    await page.getByRole("button", { name: `Remove photo ${had + 2}` }).click();
    await page.getByRole("button", { name: `Remove photo ${had + 1}` }).click();
    await save(page);
    await page.waitForTimeout(1500);
    expect(await stored(folderOf(gone.path))).toEqual(SIX);

    await publish(page);
    await expect.poll(async () => (await rows()).some((r) => r.id === gone.id)).toBe(false);
    expect(await stored(folderOf(gone.path))).toEqual([]);
    expect(await sql("select 1 from public.product_images where src = $1", [gone.url])).toEqual([]);
    expect(await stored(folderOf(kept.path))).toEqual(SIX);
    // The open product page follows by itself.
    await expect(visitor.locator(`img[src*="${folderOf(gone.path)}"]`)).toHaveCount(0, { timeout: 15_000 });
  } finally {
    await sql("delete from public.orders where id = $1", [order]);
    await shop.close();
  }

  // With the order gone, the kept file is only unused, and one button deletes it.
  await page.goto("/admin/website/media");
  await page.getByRole("button", { name: /^Delete \d+ unused$/ }).click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await expect.poll(async () => (await rows()).some((r) => r.id === kept.id)).toBe(false);
});

test("going back to an old version works although its photo was deleted", async ({ page }) => {
  test.setTimeout(90_000);
  await signIn(page, OWNER);
  await open(page);
  const had = await photos(page).count();
  await page.goto("/admin/website/versions");
  // The newest version is without the photos; the one before it still names them.
  await page.getByRole("button", { name: "Load into draft" }).nth(1).click();
  await page.getByRole("dialog").getByRole("button", { name: "Load into draft" }).click();
  await expect(page.getByText("Version loaded into the draft").first()).toBeVisible();
  await open(page);
  await expect(photos(page)).toHaveCount(had);
  await page.waitForTimeout(500);
  expect(await page.locator("main li img").evaluateAll((all) => all.filter((i) => (i as HTMLImageElement).complete && !(i as HTMLImageElement).naturalWidth).length)).toBe(0);
});

test("what one person saves appears for the other at once; unsaved edits are never overwritten", async ({ page, browser }) => {
  test.setTimeout(90_000);
  await signIn(page, OWNER);
  const other = await (await browser.newContext()).newPage();
  await signIn(other, DEVELOPER);
  await open(page);
  await other.goto(PRODUCT.path);
  const [mine, theirs] = [page, other].map((p) => p.getByRole("textbox", { name: "Description of photo 1", exact: true }));
  const before = await mine.inputValue();
  await other.waitForTimeout(6500); // the live connection starts when the page is idle

  await mine.fill("Seen by both");
  await save(page);
  await expect(theirs).toHaveValue("Seen by both", { timeout: 5000 });

  await theirs.fill("Not saved yet");
  await mine.fill(before);
  await save(page);
  await expect(other.getByText("The draft was changed somewhere else")).toBeVisible();
  await expect(theirs).toHaveValue("Not saved yet");
  await other.context().close();
});

test("discarding also deletes photos that were uploaded but never saved", async ({ page }) => {
  await signIn(page, OWNER);
  await open(page);
  const had = await photos(page).count();
  const known = (await rows()).length;
  await choose(page, [await photo("unsaved", 120)]);
  await expect(photos(page)).toHaveCount(had + 1);
  expect((await rows()).length).toBe(known + 1);
  await page.getByRole("button", { name: "Discard", exact: true }).first().click();
  await page.getByRole("button", { name: "Discard changes" }).click();
  await expect(photos(page)).toHaveCount(had);
  await expect.poll(async () => (await rows()).length).toBe(known);
});

test("on a phone: search, the state of the draft and Discard are within reach", async ({ browser }) => {
  const page = await (await browser.newContext({ viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true })).newPage();
  await signIn(page, OWNER);
  await page.goto("/admin/products");
  // Cards instead of a table that has to be scrolled sideways.
  expect(await page.locator("table").evaluate((t) => t.parentElement!.scrollWidth <= t.parentElement!.clientWidth)).toBe(true);
  await page.getByRole("button", { name: "Search", exact: true }).tap();
  await page.getByRole("combobox", { name: "Search screens and products" }).fill("coupons");
  await page.getByRole("option", { name: /Coupons/ }).tap();
  await expect(page).toHaveURL(/coupons/);
  await expect(page.getByRole("combobox", { name: "Search screens and products" })).toBeHidden();

  await page.goto(PRODUCT.path);
  const name = page.getByRole("textbox", { name: "Name", exact: true });
  const before = await name.inputValue();
  await name.fill("Changed on a phone");
  // The first visible one is the line under the bar; the second is only for screen readers.
  await expect(page.getByText("Unsaved changes").filter({ visible: true }).first()).toBeInViewport();
  await page.getByRole("button", { name: "Discard", exact: true }).tap();
  await page.getByRole("button", { name: "Discard changes" }).tap();
  await expect(name).toHaveValue(before);
  await page.context().close();
});

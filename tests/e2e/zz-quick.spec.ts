import { test } from "@playwright/test";
import { OWNER, PRODUCT, signIn } from "./helpers";
test("quick", async ({ browser }) => {
  test.setTimeout(95_000);
  const t0 = Date.now(); const log = (...a: unknown[]) => console.log("Q", ((Date.now() - t0) / 1000).toFixed(2), ...a);
  const shopper = await (await browser.newContext()).newPage();
  shopper.on("websocket", (ws) => ws.on("framereceived", (f) => String(f.payload).includes("content") && log("event")));
  shopper.on("request", (r) => r.headers()["rsc"] && !r.headers()["next-router-prefetch"] && !r.headers()["next-router-segment-prefetch"] && r.url().includes(PRODUCT.slug) && log("refresh sent"));
  shopper.on("response", async (r) => { const q = r.request().headers(); if (q["rsc"] && !q["next-router-prefetch"] && !q["next-router-segment-prefetch"] && r.url().includes(PRODUCT.slug)) { const b = await r.text().catch(() => ""); log("refresh got", r.status(), r.headers()["x-nextjs-cache"], b.match(/Quick \d|Ivory Raw Silk Three Piece Set/)?.[0], "len", b.length); } });
  await shopper.goto(`/product/${PRODUCT.slug}`);
  const page = await (await browser.newContext()).newPage();
  await signIn(page, OWNER);
  await page.goto(`/admin/products/${PRODUCT.id}`);
  const name = page.getByLabel("Name", { exact: true });
  for (let i = 0; i < 4; i++) {
    for (const n of [`Quick ${i}`, PRODUCT.name]) {
      await name.fill(n);
      await page.getByRole("button", { name: "Publish", exact: true }).click();
      await page.getByRole("button", { name: "Publish now" }).click();
      await page.getByText("Live store is up to date").first().waitFor();
      log("published", n);
    }
    await shopper.waitForTimeout(7000);
    log("ROUND", i, "shopper sees", await shopper.locator("h1").first().textContent());
  }
});

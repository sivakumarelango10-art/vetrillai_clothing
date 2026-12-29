import { existsSync } from "node:fs";
import { defineConfig, devices } from "@playwright/test";

/*
 * Browser tests. They create users and orders, so they run only against a local Supabase
 * (`npx supabase start`), with its keys in .env.e2e (see the README). Build first with the same file.
 */
const file = process.env.E2E_ENV_FILE ?? ".env.e2e";
if (existsSync(file)) process.loadEnvFile(file);
const local = (url?: string) => Boolean(url && ["127.0.0.1", "localhost"].includes(new URL(url).hostname));
// SUPABASE_URL must be there but blank: the tests then use the same names as Vercel, and a value in .env.local can't take over.
if (process.env.SUPABASE_URL !== "" || ![process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.TEST_DATABASE_URL].every(local)) {
  throw new Error("Browser tests need a local Supabase: in .env.e2e, set NEXT_PUBLIC_SUPABASE_URL and TEST_DATABASE_URL, and leave SUPABASE_URL= blank.");
}

export default defineConfig({
  testDir: "tests/e2e",
  globalSetup: "./tests/e2e/setup.ts",
  // One shared database: the files run one after another.
  workers: 1,
  timeout: 45_000,
  expect: { timeout: 12_000 },
  reporter: "list",
  use: { actionTimeout: 10_000, baseURL: "http://localhost:3006", channel: "chrome", screenshot: "only-on-failure", contextOptions: { reducedMotion: "reduce" } },
  projects: [
    { name: "desktop", testIgnore: /pages/, use: { ...devices["Desktop Chrome"], channel: "chrome", viewport: { width: 1360, height: 850 } } },
    { name: "pages-desktop", testMatch: /pages/, use: { ...devices["Desktop Chrome"], channel: "chrome" }, dependencies: ["desktop"] },
    { name: "pages-tablet", testMatch: /pages/, use: { ...devices["Galaxy Tab S4"], channel: "chrome" }, dependencies: ["desktop"] },
    { name: "pages-mobile", testMatch: /pages/, use: { ...devices["Pixel 7"], channel: "chrome" }, dependencies: ["desktop"] },
  ],
  webServer: { command: "npx next start -p 3006", url: "http://localhost:3006/login", reuseExistingServer: false, stdout: "pipe", stderr: "pipe" },
});

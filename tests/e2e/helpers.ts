import { createClient } from "@supabase/supabase-js";
import { expect, type Page } from "@playwright/test";
import pg from "pg";

/* Accounts exist only in the local test database and are recreated on every run. */
export const PASSWORD = "Local-Test-1";
export const OWNER = "owner@example.com";
export const DEVELOPER = "developer@example.com";
export const BUYER = "buyer@example.com";
export const OTHER = "other@example.com";
export const PRODUCT = { id: "vt-000", slug: "ivory-raw-silk-three-piece-set", name: "Ivory Raw Silk Three Piece Set", price: 2999 };

export async function sql<T extends pg.QueryResultRow = pg.QueryResultRow>(text: string, values: unknown[] = []) {
  const db = new pg.Client({ connectionString: process.env.TEST_DATABASE_URL });
  await db.connect();
  try {
    return (await db.query<T>(text, values)).rows;
  } finally {
    await db.end();
  }
}

export const service = () => createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } });

/** A signed-in browser-style client that talks to the database API directly, past our server. */
export async function direct(email?: string) {
  const c = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, { auth: { persistSession: false } });
  if (email) {
    const { error } = await c.auth.signInWithPassword({ email, password: PASSWORD });
    if (error) throw error;
  }
  return c;
}

/** Waits until React runs the visible form. A click before that submits it the plain HTML way. */
export const formReady = (page: Page) =>
  page.waitForFunction(() => [...document.querySelectorAll("main form")].some((f) => (f as HTMLElement).offsetParent && Object.keys(f).some((k) => k.startsWith("__reactProps"))));

/** A field by its label. After following a link, the page before is still in the document, hidden. */
export const field = (page: Page, label: string) => page.getByLabel(label, { exact: true }).filter({ visible: true });

/** Fills in the sign-in form that is open. */
export async function fillSignIn(page: Page, email: string) {
  await formReady(page);
  await field(page, "Email address").fill(email);
  await field(page, "Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
}

export async function signIn(page: Page, email: string, next = "") {
  await page.goto(`/login${next ? `?next=${encodeURIComponent(next)}` : ""}`);
  await fillSignIn(page, email);
  await expect(page).not.toHaveURL(/\/login/);
}

/** The link in the newest email to this address. */
export async function mailLink(email: string) {
  const base = process.env.MAILPIT_URL!;
  for (let i = 0; i < 40; i++) {
    const list = (await (await fetch(`${base}/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`)).json()) as { messages: { ID: string }[] };
    if (list.messages.length) {
      const mail = (await (await fetch(`${base}/api/v1/message/${list.messages[0].ID}`)).json()) as { HTML: string };
      const href = /href="([^"]+)"/.exec(mail.HTML)?.[1];
      if (href) return href.replace(/&amp;/g, "&");
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`No email for ${email}`);
}

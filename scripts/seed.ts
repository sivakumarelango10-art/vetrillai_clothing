/*
 * First publish: puts the original site content (products, pages, design) into an empty database.
 *
 *   npm run db:seed                       uses .env.local
 *   npm run db:seed -- --env other.env    uses another env file
 *
 * It refuses to run when a draft or published version already exists, so it can't overwrite edits.
 */
import { createClient } from "@supabase/supabase-js";
import { config } from "dotenv";
import { buildSeedContent } from "@/cms/seed";
import { validateContent } from "@/cms/validate";

const envFlag = process.argv.indexOf("--env");
config({ path: envFlag > 0 ? process.argv[envFlag + 1] : ".env.local", quiet: true });

const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;

async function main() {
  if (!url || !key) throw new Error("Set SUPABASE_URL and SUPABASE_SECRET_KEY first.");
  const db = createClient(url, key, { auth: { persistSession: false } });
  const existing = await db.from("cms_documents").select("id");
  if (existing.error) throw existing.error;
  if (existing.data.length) {
    console.log("The database already has website content. Nothing was changed.");
    return;
  }
  const check = validateContent(buildSeedContent());
  if (!check.ok) throw new Error(`Seed content is invalid:\n${check.issues.join("\n")}`);
  const saved = await db.rpc("cms_save_draft", { p_content: check.content, p_actor: "system", p_expected_revision: 0 });
  if (saved.error) throw saved.error;
  const published = await db.rpc("cms_publish", { p_actor: "system", p_note: "Original site content" });
  if (published.error) throw published.error;
  const { count } = await db.from("products").select("id", { count: "exact", head: true });
  console.log(`Published. ${count} products are in the database.`);
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});

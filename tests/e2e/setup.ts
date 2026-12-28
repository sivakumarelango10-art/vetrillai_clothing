import { BUYER, DEVELOPER, OTHER, OWNER, PASSWORD, PRODUCT, service, sql } from "./helpers";

/** Clean accounts, orders and limits. playwright.config.ts already refused anything but a local database. */
export default async function setup() {
  await sql("truncate private.rate_limits");
  // A run that was stopped halfway may have left the test product renamed.
  await sql("update public.cms_documents set content = jsonb_set(content, '{catalog,products,0,name}', to_jsonb($2::text)) where content #>> '{catalog,products,0,id}' = $1", [PRODUCT.id, PRODUCT.name]);
  await sql("update public.products set name = $2 where id = $1", [PRODUCT.id, PRODUCT.name]);
  // E2E_KEEP=1 with --no-deps reruns the read-only page checks on the data of the previous run.
  if (process.env.E2E_KEEP) return;
  // The older tests use every screen; 6-developer.spec.ts hides them itself.
  await sql("update public.admin_sections set hidden = false");
  await sql("delete from public.orders");
  await sql("delete from auth.users where email = any($1)", [[OWNER, DEVELOPER, BUYER, OTHER]]);
  await sql("update public.product_inventory set quantity = 20 where id = $1", [PRODUCT.id]);
  await fetch(`${process.env.MAILPIT_URL}/api/v1/messages`, { method: "DELETE" });
  for (const email of [DEVELOPER, BUYER, OTHER]) {
    const { error } = await service().auth.admin.createUser({ email, password: PASSWORD, email_confirm: true, user_metadata: { full_name: "Test Buyer", role: "admin" } });
    if (error) throw error;
  }
  await sql("select private.set_user_role($1, 'developer')", [DEVELOPER]);
}

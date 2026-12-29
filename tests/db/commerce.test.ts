import { randomUUID } from "node:crypto";
import pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

/*
 * Runs against a disposable local Supabase database, never a real project:
 *   TEST_DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:57322/postgres npm test
 * Without it these tests are reported as skipped.
 */
const url = process.env.TEST_DATABASE_URL ?? "";
const isLocal = /@(127\.0\.0\.1|localhost):/.test(url);

const ADDRESS = JSON.stringify({ line1: "1 Test Street", city: "Chennai", state: "Tamil Nadu", pincode: "600001" });
const CONTACT = JSON.stringify({ name: "Test Buyer", email: "buyer@example.com", phone: "9876543210" });

describe.skipIf(!isLocal)("commerce database", () => {
  const pool = new pg.Pool({ connectionString: url, max: 30 });
  const users: string[] = [];
  let anna = "";
  let bala = "";
  let admin = "";
  let item = { productId: "", size: "", color: "", inventoryId: "", price: 0 };

  const one = async <T = Record<string, unknown>>(sql: string, args: unknown[] = []) => (await pool.query(sql, args)).rows[0] as T;

  async function newUser(email = `t-${randomUUID()}@example.com`, confirmed = true, meta: object = {}) {
    const id = randomUUID();
    await pool.query(
      "insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at, raw_user_meta_data, created_at, updated_at) values ($1, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', $2, $3, $4, now(), now())",
      [id, email, confirmed ? new Date() : null, JSON.stringify(meta)],
    );
    users.push(id);
    return id;
  }

  /** Runs SQL exactly as the Data API would for this visitor. */
  async function as(user: string | null, sql: string, args: unknown[] = []) {
    const c = await pool.connect();
    try {
      await c.query("begin");
      await c.query(`set local role ${user ? "authenticated" : "anon"}`);
      await c.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify(user ? { sub: user, role: "authenticated" } : { role: "anon" })]);
      const res = await c.query(sql, args);
      return { rows: res.rows, count: res.rowCount ?? 0, error: "" };
    } catch (e) {
      return { rows: [], count: 0, error: (e as Error).message };
    } finally {
      await c.query("rollback");
      c.release();
    }
  }

  const setStock = (n: number) => pool.query("update product_inventory set quantity = $1 where id = $2", [n, item.inventoryId]);
  const stock = async () => (await one<{ quantity: number }>("select quantity from product_inventory where id = $1", [item.inventoryId])).quantity;
  const basket = (quantity = 1) => JSON.stringify([{ productId: item.productId, size: item.size, color: item.color, quantity }]);

  type Result = { ok: boolean; error?: string; reason?: string; id: string; total: number; repeated?: boolean; discount?: number };
  async function quote(user: string | null, { quantity = 1, coupon = "", payment = "razorpay", items = basket(quantity) } = {}) {
    return (await one<{ q: Result }>("select quote_order($1, $2, $3, 'standard', $4) q", [user, items, coupon, payment])).q;
  }
  async function order(user: string, { quantity = 1, coupon = "", payment = "razorpay", key = randomUUID() as string, total = undefined as number | undefined } = {}) {
    const expected = total ?? (await quote(user, { quantity, coupon, payment })).total ?? 0;
    return (await one<{ q: Result }>("select create_order($1, $2, $3, $4, 'standard', $5, $6, $7, $8) q", [user, key, basket(quantity), coupon, payment, CONTACT, ADDRESS, expected])).q;
  }
  const orderRow = (id: string) => one<{ status: string; payment_status: string }>("select status, payment_status from orders where id = $1", [id]);
  const event = async (type: string, rzp: string, pay: string, amount: number, id = randomUUID() as string) =>
    (await one<{ r: string }>("select process_payment_event($1, $2, $3, $4, $5, 'INR', 'upi', 'declined') r", [id, type, rzp, pay, amount])).r;
  async function onlineOrder(user: string, opts = {}) {
    const o = await order(user, opts);
    const rzp = `order_${randomUUID()}`;
    await one("select attach_provider_order($1, $2)", [o.id, rzp]);
    return { ...o, rzp, pay: `pay_${randomUUID()}` };
  }

  beforeAll(async () => {
    [anna, bala, admin] = await Promise.all([newUser(), newUser(), newUser()]);
    await pool.query("update profiles set role = 'admin' where id = $1", [admin]);
    const v = await one<{ product_id: string; size: string; color: string; inventory_id: string; price: string }>(
      "select v.product_id, v.size, v.color, v.inventory_id, coalesce(p.sale_price, p.price) price from product_variants v join products p on p.id = v.product_id where v.active and p.status = 'published' order by v.id limit 1",
    );
    if (!v) throw new Error("Seed the local database first: npm run db:seed -- --env <local env file>");
    item = { productId: v.product_id, size: v.size, color: v.color, inventoryId: v.inventory_id, price: Number(v.price) };
    await pool.query(
      `insert into coupons (code, type, value, min_subtotal, max_discount, usage_limit, per_user_limit, first_order_only, expires_at, active) values
       ('TESTHALF', 'percent', 50, 0, 100, null, null, false, null, true), ('TESTONCE', 'flat', 10, 0, null, 1, null, false, null, true),
       ('TESTMINE', 'flat', 10, 0, null, null, 1, false, null, true), ('TESTFIRST', 'flat', 10, 0, null, null, null, true, null, true),
       ('TESTOLD', 'flat', 10, 0, null, null, null, false, now() - interval '1 day', true), ('TESTBIG', 'flat', 10, 999999, null, null, null, false, null, true)
       on conflict (code) do nothing`,
    );
  });

  afterAll(async () => {
    await pool.query("delete from orders where user_id = any($1)", [users]);
    await pool.query("delete from auth.users where id = any($1)", [users]);
    await pool.query("delete from coupons where code like 'TEST%'");
    await pool.query("delete from private.rate_limits where key like 'test:%'");
    await setStock(20);
    await pool.end();
  });

  describe("accounts and roles", () => {
    it("ignores a role sent with the sign-up form", async () => {
      const id = await newUser(undefined, true, { role: "admin", full_name: "Mallory", phone: "not a phone" });
      expect(await one("select role, full_name, phone from profiles where id = $1", [id])).toEqual({ role: "user", full_name: "Mallory", phone: "" });
    });

    it("never lets a customer change their role, status or email", async () => {
      for (const sql of ["update profiles set role = 'admin' where id = $1", "update profiles set account_status = 'active' where id = $1", "update profiles set email = 'x@y.z' where id = $1"]) {
        expect((await as(anna, sql, [anna])).error).toMatch(/permission denied/);
      }
      expect((await as(anna, "update profiles set full_name = 'Anna' where id = $1", [anna])).count).toBe(1);
      expect((await as(anna, "update profiles set full_name = 'Hacked' where id = $1", [bala])).count).toBe(0);
    });

    it("promotes the first administrator once, only with a verified matching email", async () => {
      const c = await pool.connect();
      try {
        await c.query("begin");
        await c.query("update profiles set role = 'user' where role = 'admin'");
        const email = "boss@example.com";
        const [pending, verified] = [randomUUID(), randomUUID()];
        const add = "insert into auth.users (id, email, email_confirmed_at) values ($1, $2, $3)";
        const boot = async (id: string, mail: string) => (await c.query("select bootstrap_admin($1, $2) r", [id, mail])).rows[0].r;
        await c.query(add, [pending, email, null]);
        expect(await boot(pending, email)).toBe(false);
        await c.query("delete from auth.users where id = $1", [pending]);
        await c.query(add, [verified, email, new Date()]);
        expect(await boot(anna, email)).toBe(false);
        expect(await boot(verified, "")).toBe(false);
        expect(await boot(verified, "BOSS@example.com")).toBe(true);
        expect(await boot(verified, email)).toBe(false);
        expect(await boot(anna, (await c.query("select email from profiles where id = $1", [anna])).rows[0].email)).toBe(false);
        expect((await c.query("select count(*)::int n from profiles where role = 'admin'")).rows[0].n).toBe(1);
      } finally {
        await c.query("rollback");
        c.release();
      }
    });

    it("suspends customers but never administrators", async () => {
      await expect(pool.query("select set_account_status($1, 'suspended', $1, 'admin')", [admin])).rejects.toThrow(/Only customer/);
      const c = await newUser();
      await pool.query("select set_account_status($1, 'suspended', $2, 'admin')", [c, admin]);
      expect((await as(c, "update profiles set full_name = 'x' where id = $1", [c])).count).toBe(0);
      expect(await order(c, { total: 1 })).toMatchObject({ ok: false, error: "account" });
    });
  });

  describe("row level security", () => {
    it("is on for every public table", async () => {
      const { rows } = await pool.query("select relname from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity");
      expect(rows).toEqual([]);
    });

    it("gives browser keys no server function", async () => {
      const { rows } = await pool.query(
        "select p.proname from pg_proc p where p.pronamespace = 'public'::regnamespace and (has_function_privilege('anon', p.oid, 'execute') or has_function_privilege('authenticated', p.oid, 'execute')) and p.prorettype <> 'event_trigger'::regtype",
      );
      expect(rows.map((r) => r.proname)).toEqual(["is_cms_admin"]);
      expect((await as(anna, "select private.set_user_role('a', 'admin')")).error).toMatch(/permission denied/);
    });

    it("lets browser keys write only the customer's own details", async () => {
      const { rows } = await pool.query(
        "select distinct table_name from information_schema.role_table_grants where table_schema = 'public' and grantee in ('anon', 'authenticated') and privilege_type in ('INSERT', 'UPDATE', 'DELETE', 'TRUNCATE') order by 1",
      );
      expect(rows.map((r) => r.table_name)).toEqual(["restock_requests", "user_addresses", "user_preferences", "wishlist_items"]);
    });

    it("keeps orders, payments and addresses private to their owner", async () => {
      await setStock(20);
      const o = await order(anna);
      await pool.query("insert into user_addresses (user_id, full_name, phone, line1, city, state, pincode) values ($1, 'Anna', '9876543210', '1 Test Street', 'Chennai', 'Tamil Nadu', '600001')", [anna]);
      const tables: [string, string][] = [["orders", "id"], ["order_items", "order_id"], ["order_status_history", "order_id"]];
      for (const [table, col] of tables) {
        const sql = `select ${col} from ${table} where ${col} = $1`;
        expect((await as(anna, sql, [o.id])).count, table).toBeGreaterThan(0);
        expect((await as(admin, sql, [o.id])).count, table).toBeGreaterThan(0);
        expect((await as(bala, sql, [o.id])).count, table).toBe(0);
        expect((await as(null, sql, [o.id])).error, table).toMatch(/permission denied/);
      }
      expect((await as(anna, "select status from payments where order_id = $1", [o.id])).count).toBe(1);
      expect((await as(bala, "select status from payments where order_id = $1", [o.id])).count).toBe(0);
      expect((await as(bala, "select id from user_addresses")).count).toBe(0);
      expect((await as(bala, "select id from profiles")).rows).toEqual([{ id: bala }]);
      expect((await as(admin, "select id from profiles")).count).toBeGreaterThan(2);
      expect((await as(anna, "insert into user_addresses (user_id, full_name, phone, line1, city, state, pincode) values ($1, 'Anna', '9876543210', '1 Test Street', 'Chennai', 'TN', '600001')", [bala])).error).toMatch(/row-level security/);
      expect((await as(anna, "update user_addresses set user_id = $1", [bala])).error).toMatch(/row-level security/);
    });

    it("blocks customers from prices, stock, order totals, payments, coupons and the audit log", async () => {
      for (const sql of ["update products set price = 1", "update product_inventory set quantity = 999", "update orders set total = 1", "update payments set status = 'captured'", "delete from audit_logs", "insert into coupons (code, type) values ('FREE', 'flat')", "update cms_documents set revision = 1"]) {
        expect((await as(anna, sql)).error, sql).toMatch(/permission denied/);
      }
      for (const table of ["audit_logs", "coupons", "product_inventory", "cms_documents", "contact_messages", "campaigns", "publish_history", "homepage_config"]) {
        expect((await as(anna, `select * from ${table}`)).rows, table).toEqual([]);
      }
      expect((await as(null, "select * from audit_logs")).error).toMatch(/permission denied/);
    });

    it("shows visitors published products only", async () => {
      const hidden = await one<{ id: string }>("insert into products (id, slug, name, price, status) values ('t-hidden', 't-hidden', 'Hidden', 10, 'draft') returning id");
      expect((await as(null, "select id from products where id = $1", [hidden.id])).count).toBe(0);
      expect((await as(admin, "select id from products where id = $1", [hidden.id])).count).toBe(1);
      expect((await as(null, "select id from products")).count).toBeGreaterThan(0);
      await pool.query("delete from products where id = 't-hidden'");
    });

    it("holds reviews for moderation and decides 'verified' itself", async () => {
      const insert = "insert into product_reviews (product_id, user_id, author_name, rating, title, body) values ($1, $2, 'Anna', 5, 'Lovely', 'Fits beautifully.')";
      expect((await as(anna, insert, [item.productId, anna])).count).toBe(1);
      expect((await as(anna, insert, [item.productId, bala])).error).toMatch(/row-level security/);
      expect((await as(anna, "insert into product_reviews (product_id, user_id, author_name, rating, title, body, verified, status) values ($1, $2, 'Anna', 5, 'Lovely', 'Fits beautifully.', true, 'approved')", [item.productId, anna])).error).toMatch(/permission denied/);
      const saved = await one("insert into product_reviews (product_id, user_id, author_name, rating, title, body, verified, status) values ($1, $2, 'Bala', 5, 'Lovely', 'Fits beautifully.', true, 'approved') returning verified, status", [item.productId, bala]);
      expect(saved).toEqual({ verified: false, status: "pending" });
      expect(await as(null, "select id from product_reviews where author_name = 'Bala'")).toEqual({ rows: [], count: 0, error: "" });
    });

    it("limits live channels to their audience", async () => {
      const canRead = async (user: string | null, topic: string) => {
        const c = await pool.connect();
        try {
          await c.query("begin");
          await c.query("select realtime.send('{}'::jsonb, 'x', $1, true)", [topic]);
          await c.query(`set local role ${user ? "authenticated" : "anon"}`);
          await c.query("select set_config('request.jwt.claims', $1, true), set_config('realtime.topic', $2, true)", [JSON.stringify(user ? { sub: user, role: "authenticated" } : { role: "anon" }), topic]);
          return ((await c.query("select 1 from realtime.messages where topic = $1", [topic])).rowCount ?? 0) > 0;
        } finally {
          await c.query("rollback");
          c.release();
        }
      };
      expect(await canRead(null, "store")).toBe(true);
      expect(await canRead(anna, "admin")).toBe(false);
      expect(await canRead(admin, "admin")).toBe(true);
      expect(await canRead(anna, `user:${anna}`)).toBe(true);
      expect(await canRead(bala, `user:${anna}`)).toBe(false);
      expect(await canRead(null, `user:${anna}`)).toBe(false);
    });
  });

  describe("orders and stock", () => {
    it("prices the basket from the database and rejects anything else", async () => {
      await setStock(20);
      const q = await quote(anna, { quantity: 2 });
      expect(q).toMatchObject({ ok: true, subtotal: item.price * 2 });
      expect(await order(anna, { quantity: 2, total: 1 })).toMatchObject({ ok: false, error: "price_changed" });
      expect(await quote(anna, { items: JSON.stringify([{ ...item, size: "XXXL", quantity: 1 }]) })).toMatchObject({ ok: false, error: "items", problems: [{ reason: "unavailable" }] });
      expect(await quote(anna, { quantity: -1 })).toMatchObject({ ok: false, problems: [{ reason: "quantity" }] });
      expect(await quote(anna, { items: "[]" })).toMatchObject({ ok: false, error: "empty" });
      await setStock(1);
      expect(await quote(anna, { quantity: 2 })).toMatchObject({ ok: false, problems: [{ reason: "stock", available: 1 }] });
    });

    it("never oversells when many people check out at once", async () => {
      await setStock(5);
      const buyers = await Promise.all(Array.from({ length: 20 }, () => newUser()));
      const { total } = await quote(anna);
      const results = await Promise.all(buyers.map((b) => order(b, { total })));
      expect(results.filter((r) => r.ok)).toHaveLength(5);
      expect(results.filter((r) => !r.ok).every((r) => r.error === "items")).toBe(true);
      expect(await stock()).toBe(0);
      await expect(pool.query("update product_inventory set quantity = -1 where id = $1", [item.inventoryId])).rejects.toThrow(/check constraint/);
    });

    it("creates one order for a double click", async () => {
      await setStock(20);
      const key = randomUUID();
      const buyer = await newUser();
      const { total } = await quote(buyer);
      const results = await Promise.all(Array.from({ length: 6 }, () => order(buyer, { key, total })));
      expect(new Set(results.map((r) => r.id)).size).toBe(1);
      expect(results.filter((r) => !r.repeated)).toHaveLength(1);
      expect(await stock()).toBe(19);
    });

    it("keeps the order as it was bought when the product changes", async () => {
      const o = await order(await newUser());
      const before = await one("select name, unit_price from order_items where order_id = $1", [o.id]);
      const c = await pool.connect();
      await c.query("begin");
      await c.query("update products set name = 'Renamed', price = 99999, sale_price = null where id = $1", [item.productId]);
      expect((await c.query("select name, unit_price from order_items where order_id = $1", [o.id])).rows[0]).toEqual(before);
      await c.query("rollback");
      c.release();
    });

    it("allows only sensible status changes and restocks once", async () => {
      await setStock(10);
      const move = async (id: string, from: string, to: string, restock = false) => (await one<{ r: string }>("select set_order_status($1, $2, $3, $6, $4, $5, 'admin') r", [id, from, to, restock, admin, to === "cancelled" ? "Out of fabric" : ""])).r;
      const cod = await order(await newUser(), { payment: "cod", quantity: 2 });
      expect(await stock()).toBe(8);
      expect(await move(cod.id, "pending", "delivered")).toBe("not_allowed");
      expect(await move(cod.id, "confirmed", "processing")).toBe("stale");
      for (const [from, to] of [["pending", "confirmed"], ["confirmed", "processing"], ["processing", "shipped"], ["shipped", "delivered"]]) expect(await move(cod.id, from, to)).toBe("ok");
      // Handing over the parcel says nothing about the cash.
      expect(await orderRow(cod.id)).toEqual({ status: "delivered", payment_status: "pending" });
      expect(await one("select mark_cod_paid($1, $2, 'admin') r", [cod.id, admin])).toEqual({ r: true });
      expect(await one("select mark_cod_paid($1, $2, 'admin') r", [cod.id, admin])).toEqual({ r: false });
      expect(await orderRow(cod.id)).toEqual({ status: "delivered", payment_status: "paid" });
      expect(await move(cod.id, "delivered", "returned", true)).toBe("ok");
      expect(await stock()).toBe(10);
      expect(await orderRow(cod.id)).toEqual({ status: "returned", payment_status: "refund_due" });
      expect(await move(cod.id, "returned", "cancelled")).toBe("not_allowed");

      const online = await order(await newUser());
      expect(await move(online.id, "pending", "confirmed")).toBe("unpaid");
      expect(await move(online.id, "pending", "cancelled")).toBe("ok");
      expect(await move(online.id, "pending", "cancelled")).toBe("stale");
      expect(await stock()).toBe(10);
    });

    it("lets customers cancel only their own unconfirmed order", async () => {
      const o = await order(anna);
      const cancel = async (u: string) => (await one<{ r: boolean }>("select cancel_my_order($1, $2) r", [u, o.id])).r;
      expect(await cancel(bala)).toBe(false);
      expect(await cancel(anna)).toBe(true);
      expect(await cancel(anna)).toBe(false);
    });

    it("needs a reason to cancel, keeps it, and stops there", async () => {
      await setStock(5);
      const o = await order(anna, { payment: "cod", quantity: 3 });
      const cancel = async (note: string) => (await one<{ r: string }>("select set_order_status($1, 'pending', 'cancelled', $2, false, $3, 'admin') r", [o.id, note, admin])).r;
      expect(await cancel("  ")).toBe("reason_required");
      expect(await stock()).toBe(2);
      // Two administrators at the same moment: one of them wins, and the pieces come back once.
      expect((await Promise.all([cancel("Colour ran out"), cancel("Colour ran out")])).sort()).toEqual(["ok", "stale"]);
      expect(await stock()).toBe(5);
      expect(await one("select cancel_reason, cancel_note, payment_status, stock_held from orders where id = $1", [o.id])).toEqual({ cancel_reason: "store", cancel_note: "Colour ran out", payment_status: "void", stock_held: false });
      for (const to of ["confirmed", "processing", "shipped", "delivered", "pending"]) {
        expect((await one<{ r: string }>("select set_order_status($1, 'cancelled', $2, 'x', false, $3, 'admin') r", [o.id, to, admin])).r).toBe("not_allowed");
      }
      expect((await one<{ r: boolean }>("select private.move_stock($1, 1, 'cancelled') r", [o.id])).r).toBe(false);
      expect(await stock()).toBe(5);
    });

    it("takes cash with the delivery only when somebody says so", async () => {
      await setStock(5);
      const o = await order(anna, { payment: "cod" });
      const move = async (from: string, to: string, cash = false, tracking: string | null = null) => (await one<{ r: string }>("select set_order_status($1, $2, $3, '', false, $4, 'admin', $5, $6) r", [o.id, from, to, admin, cash, tracking])).r;
      expect((await one<{ r: boolean }>("select mark_cod_paid($1, $2, 'admin') r", [o.id, admin])).r).toBe(false);
      await move("pending", "confirmed");
      await move("confirmed", "processing");
      expect(await move("processing", "shipped", false, JSON.stringify({ courier: "Test Courier", number: "T1", url: "https://track.example/T1" }))).toBe("ok");
      expect(await one("select courier, tracking_number, tracking_url from orders where id = $1", [o.id])).toEqual({ courier: "Test Courier", tracking_number: "T1", tracking_url: "https://track.example/T1" });
      expect(await move("shipped", "delivered", true)).toBe("ok");
      expect((await orderRow(o.id)).payment_status).toBe("paid");
      expect((await pool.query("select provider, status, method, actor_id from payment_attempts where order_id = $1", [o.id])).rows).toEqual([{ provider: "cod", status: "paid", method: "cash", actor_id: admin }]);
    });

    it("stores tracking from packing on, and only secure links", async () => {
      await setStock(5);
      const o = await order(anna, { payment: "cod" });
      const track = (url: string) => one<{ r: string }>("select set_order_tracking($1, $2, $3, 'admin') r", [o.id, JSON.stringify({ courier: "Test Courier", number: "T2", url }), admin]);
      expect((await track("https://track.example/T2")).r).toBe("not_allowed");
      await pool.query("select set_order_status($1, 'pending', 'confirmed', '', false, $2, 'admin'), set_order_status($1, 'confirmed', 'processing', '', false, $2, 'admin')", [o.id, admin]);
      expect((await track("https://track.example/T2")).r).toBe("ok");
      await expect(track("javascript:alert(1)")).rejects.toThrow(/tracking_url/);
      await expect(track("http://track.example")).rejects.toThrow(/tracking_url/);
    });

    it("writes down every change of the stock: how much, why, for which order and by whom", async () => {
      // Unpaid orders of an earlier run may have expired since; they would give their pieces back below.
      await pool.query("select release_expired_orders()");
      await setStock(9);
      const since = (await one<{ id: string }>("select max(id) id from stock_movements")).id;
      const buyer = await newUser();
      const o = await order(buyer, { payment: "cod", quantity: 2 });
      await pool.query("select cancel_my_order($1, $2, 'Wrong size')", [buyer, o.id]);
      const late = await order(buyer);
      await pool.query("update orders set expires_at = now() - interval '1 minute' where id = $1", [late.id]);
      await pool.query("select release_expired_orders()");
      await pool.query("select set_inventory($1, 12, 9, $2, 'admin')", [item.inventoryId, admin]);
      await setStock(4);
      const { email } = await one<{ email: string }>("select email from profiles where id = $1", [admin]);
      const { rows } = await pool.query("select previous, quantity, change, kind, order_id, actor, option from stock_movements where inventory_id = $1 and id > $2 order by id", [item.inventoryId, since]);
      expect(rows.map((r) => [r.previous, r.quantity, r.change, r.kind, r.order_id, r.actor])).toEqual([
        [9, 7, -2, "sale", o.id, "Customer"],
        [7, 9, 2, "cancelled", o.id, "Customer"],
        [9, 8, -1, "sale", late.id, "Customer"],
        [8, 9, 1, "expired", late.id, "System"],
        [9, 12, 3, "adjusted", null, email],
        [12, 4, -8, "other", null, "System"],
      ]);
      expect(rows[0].option).toContain(item.size);
      expect(await one("select cancel_note from orders where id = $1", [o.id])).toEqual({ cancel_note: "Wrong size" });
    });

    it("counts the orders for the administrator", async () => {
      const s = (await one<{ s: Record<string, number> }>("select admin_order_stats() s")).s;
      expect(s.total).toBe(s.pending + s.confirmed + s.processing + s.shipped + s.delivered + s.cancelled + s.returned);
      expect(s.total).toBe(s.cod + s.razorpay);
    });

    it("doesn't overwrite stock that changed while the admin was looking", async () => {
      await setStock(7);
      const set = async (to: number, expected: number) => (await one<{ r: number }>("select set_inventory($1, $2, $3, $4, 'admin') r", [item.inventoryId, to, expected, admin])).r;
      expect(await set(50, 9)).toBe(7);
      expect(await stock()).toBe(7);
      expect(await set(50, 7)).toBe(50);
    });
  });

  describe("coupons", () => {
    it("applies limits on the server", async () => {
      await setStock(100);
      expect(await quote(anna, { coupon: "testhalf" })).toMatchObject({ ok: true, discount: 100 });
      expect(await quote(anna, { coupon: "NOPE" })).toMatchObject({ error: "coupon", reason: "invalid" });
      expect(await quote(anna, { coupon: "TESTOLD" })).toMatchObject({ reason: "expired" });
      expect(await quote(anna, { coupon: "TESTBIG" })).toMatchObject({ reason: "minimum" });
      const buyer = await newUser();
      expect((await order(buyer, { coupon: "TESTMINE" })).ok).toBe(true);
      expect(await quote(buyer, { coupon: "TESTMINE" })).toMatchObject({ reason: "already_used" });
      expect(await quote(buyer, { coupon: "TESTFIRST" })).toMatchObject({ reason: "first_order" });
    });

    it("can't be redeemed past its limit, and is returned on cancellation", async () => {
      const buyers = await Promise.all(Array.from({ length: 10 }, () => newUser()));
      const { total } = await quote(anna, { coupon: "TESTONCE" });
      const results = await Promise.all(buyers.map((b) => order(b, { coupon: "TESTONCE", total })));
      const winner = results.findIndex((r) => r.ok);
      expect(results.filter((r) => r.ok)).toHaveLength(1);
      expect(await quote(anna, { coupon: "TESTONCE" })).toMatchObject({ reason: "used_up" });
      await pool.query("select cancel_my_order($1, $2)", [buyers[winner], results[winner].id]);
      expect(await quote(anna, { coupon: "TESTONCE" })).toMatchObject({ ok: true });
    });
  });

  describe("payments", () => {
    it("confirms once however often the payment is reported", async () => {
      await setStock(10);
      const o = await onlineOrder(await newUser());
      const id = randomUUID();
      const results = await Promise.all([
        event("payment.captured", o.rzp, o.pay, o.total, id),
        event("payment.captured", o.rzp, o.pay, o.total, id),
        event("order.paid", o.rzp, o.pay, o.total),
        one<{ r: string }>("select confirm_payment($1, $2, $3, 'INR', 'upi') r", [o.rzp, o.pay, o.total]).then((x) => x.r),
      ]);
      expect(results.filter((r) => r === "confirmed")).toHaveLength(1);
      expect(results).toContain("duplicate_event");
      expect(await orderRow(o.id)).toEqual({ status: "confirmed", payment_status: "paid" });
      expect(await stock()).toBe(9);
      expect((await one<{ n: number }>("select count(*)::int n from order_status_history where order_id = $1 and status = 'confirmed'", [o.id])).n).toBe(1);
    });

    it("refuses the wrong amount and unknown orders", async () => {
      const o = await onlineOrder(await newUser());
      expect(await event("payment.captured", o.rzp, o.pay, 1)).toBe("amount_mismatch");
      expect(await event("payment.captured", "order_nope", o.pay, o.total)).toBe("unknown_order");
      expect((await orderRow(o.id)).status).toBe("pending");
    });

    it("keeps a failed payment open for another try", async () => {
      const o = await onlineOrder(await newUser());
      expect(await event("payment.failed", o.rzp, o.pay, o.total)).toBe("failed");
      expect(await orderRow(o.id)).toEqual({ status: "pending", payment_status: "failed" });
      expect(await event("payment.captured", o.rzp, `pay_${randomUUID()}`, o.total)).toBe("confirmed");
      expect(await event("payment.failed", o.rzp, o.pay, o.total)).toBe("ignored");
      expect((await orderRow(o.id)).payment_status).toBe("paid");
    });

    it("a failure reported after the order was cancelled changes nothing and asks nobody to try again", async () => {
      const u = await newUser();
      const o = await onlineOrder(u);
      expect((await one<{ ok: boolean }>("select cancel_my_order($1, $2) as ok", [u, o.id])).ok).toBe(true);
      expect(await event("payment.failed", o.rzp, o.pay, o.total)).toBe("ignored");
      expect(await orderRow(o.id)).toEqual({ status: "cancelled", payment_status: "void" });
    });

    it("returns held stock when nobody pays, and handles money that arrives late", async () => {
      await setStock(2);
      const [late, tooLate] = [await onlineOrder(await newUser()), await onlineOrder(await newUser())];
      expect(await stock()).toBe(0);
      await pool.query("update orders set expires_at = now() - interval '1 minute' where id = any($1)", [[late.id, tooLate.id]]);
      await Promise.all([pool.query("select release_expired_orders()"), pool.query("select release_expired_orders()")]);
      expect(await stock()).toBe(2);
      expect(await event("payment.captured", late.rzp, late.pay, late.total)).toBe("confirmed");
      expect(await stock()).toBe(1);
      await setStock(0);
      expect(await event("payment.captured", tooLate.rzp, tooLate.pay, tooLate.total)).toBe("refund_due");
      expect(await orderRow(tooLate.id)).toEqual({ status: "cancelled", payment_status: "refund_due" });
      expect(await event("refund.processed", "", tooLate.pay, tooLate.total)).toBe("refunded");
      expect((await orderRow(tooLate.id)).payment_status).toBe("refunded");
    });

    it("keeps every try to pay", async () => {
      await setStock(10);
      const buyer = await newUser();
      const o = await onlineOrder(buyer);
      const tries = async () => (await pool.query("select status, provider_payment_id as pay, reason from payment_attempts where order_id = $1 order by id", [o.id])).rows;
      const open = () => pool.query("select start_payment_attempt($1)", [o.id]);
      await open();
      await open();
      expect(await tries()).toHaveLength(1);
      await pool.query("select close_payment_attempt($1, $2)", [bala, o.id]);
      expect((await tries())[0].status).toBe("started");
      await pool.query("select close_payment_attempt($1, $2)", [buyer, o.id]);
      await open();
      const failed = `pay_${randomUUID()}`;
      await event("payment.failed", o.rzp, failed, o.total);
      expect(await event("payment.captured", o.rzp, o.pay, o.total)).toBe("confirmed");
      // Reported again by the browser, and a second payment for the same order.
      await pool.query("select confirm_payment($1, $2, $3, 'INR', 'upi')", [o.rzp, o.pay, o.total]);
      const twice = `pay_${randomUUID()}`;
      expect(await event("payment.captured", o.rzp, twice, o.total)).toBe("duplicate_payment");
      expect((await tries()).map((t) => [t.status, t.pay])).toEqual([["cancelled", null], ["failed", failed], ["paid", o.pay], ["duplicate", twice]]);
      expect(await stock()).toBe(9);
      // Giving the second payment back leaves the order paid.
      expect((await one<{ r: string }>("select record_refund($1, 'rfnd_twice', $2, 'processed') r", [twice, o.total])).r).toBe("refunded");
      expect(await orderRow(o.id)).toEqual({ status: "confirmed", payment_status: "paid" });
    });

    it("counts a refund only when Razorpay has processed it, and only once", async () => {
      await setStock(10);
      const o = await onlineOrder(await newUser());
      await event("payment.captured", o.rzp, o.pay, o.total);
      await pool.query("select set_order_status($1, 'confirmed', 'cancelled', 'Fabric fault', false, $2, 'admin')", [o.id, admin]);
      expect(await orderRow(o.id)).toEqual({ status: "cancelled", payment_status: "refund_due" });
      expect(await stock()).toBe(10);
      const id = `rfnd_${randomUUID()}`;
      const refund = async (status: string, ref = id) => (await one<{ r: string }>("select record_refund($1, $2, $3, $4, '', $5, 'admin') r", [o.pay, ref, o.total, status, admin])).r;
      expect(await refund("pending")).toBe("refund_started");
      expect((await orderRow(o.id)).payment_status).toBe("refund_due");
      expect(await refund("failed")).toBe("refund_failed");
      expect((await orderRow(o.id)).payment_status).toBe("refund_due");
      const second = `rfnd_${randomUUID()}`;
      const hook = async (type: string) => (await one<{ r: string }>("select process_payment_event($1, $2, '', $3, $4, 'INR', '', '', $5) r", [randomUUID(), type, o.pay, o.total, second])).r;
      expect(await hook("refund.processed")).toBe("refunded");
      // The other messages about it arrive late and twice.
      expect(await hook("refund.processed")).toBe("repeated");
      expect(await hook("refund.created")).toBe("repeated");
      expect(await refund("processed", second)).toBe("repeated");
      expect((await orderRow(o.id)).payment_status).toBe("refunded");
      expect(await one("select refunded_amount::float a, status from payments where order_id = $1", [o.id])).toEqual({ a: o.total, status: "refunded" });
      expect((await one<{ r: string }>("select record_refund('pay_nobody', 'rfnd_x', 10, 'processed') r")).r).toBe("unknown_payment");
    });

    it("tells the customer once about each step, and nobody else", async () => {
      await setStock(10);
      const buyer = await newUser();
      const o = await onlineOrder(buyer);
      await event("payment.failed", o.rzp, `pay_${randomUUID()}`, o.total);
      await event("payment.failed", o.rzp, `pay_${randomUUID()}`, o.total);
      await event("payment.captured", o.rzp, o.pay, o.total);
      await event("order.paid", o.rzp, o.pay, o.total);
      await pool.query("select set_order_status($1, 'confirmed', 'cancelled', 'Fabric fault', false, $2, 'admin')", [o.id, admin]);
      for (const status of ["pending", "pending", "processed", "processed"]) await pool.query("select record_refund($1, $2, $3, $4)", [o.pay, `rfnd_${o.id}`, o.total, status]);
      const sql = "select kind from customer_notifications where order_id = $1 order by id";
      const mine = await as(buyer, sql, [o.id]);
      expect(mine.rows.map((r) => r.kind).sort()).toEqual(["cancelled", "confirmed", "payment_failed", "payment_received", "placed", "refund_completed", "refund_started"]);
      expect((await as(bala, sql, [o.id])).count).toBe(0);
      expect((await as(null, sql, [o.id])).error).toMatch(/permission denied/);
      for (const table of ["payment_attempts", "refunds"]) {
        expect((await as(buyer, `select status from ${table} where order_id = $1`, [o.id])).count, table).toBeGreaterThan(0);
        expect((await as(bala, `select status from ${table} where order_id = $1`, [o.id])).count, table).toBe(0);
        expect((await as(buyer, `select actor_id from ${table}`)).error, table).toMatch(/permission denied/);
        expect((await as(buyer, `delete from ${table}`)).error, table).toMatch(/permission denied/);
      }
      expect((await as(buyer, "select id from stock_movements")).count).toBe(0);
      expect((await as(buyer, "select actor_id from order_status_history")).error).toMatch(/permission denied/);
      expect((await as(buyer, "update customer_notifications set read_at = now()")).error).toMatch(/permission denied/);
    });
  });

  it("limits repeated attempts across servers", async () => {
    const hit = async (k: string) => (await one<{ r: number }>("select rate_limit_hit('test', $1, '{3,100}', '{60,3600}') r", [[k, k]])).r;
    const key = randomUUID();
    const waits = await Promise.all(Array.from({ length: 10 }, () => hit(key)));
    expect(waits.filter((w) => w === 0)).toHaveLength(3);
    expect(Math.max(...waits)).toBeLessThanOrEqual(60);
    expect(await hit(randomUUID())).toBe(0);
  });

  it("publishes again without touching live stock, and archives removed products", async () => {
    await setStock(3);
    const c = await pool.connect();
    try {
      await c.query("begin");
      const doc = (await c.query("select content from cms_documents where id = 'published'")).rows[0].content;
      const gone = doc.catalog.products.find((p: { id: string }) => p.id !== item.productId);
      doc.catalog.products = doc.catalog.products.filter((p: { id: string }) => p.id !== gone.id).map((p: { id: string; price: number }) => (p.id === item.productId ? { ...p, price: p.price + 1000, stock: 500 } : p));
      await c.query("update cms_documents set content = $1 where id = 'draft'", [JSON.stringify(doc)]);
      await c.query("select * from cms_publish('admin@example.com', 'test', $1)", [admin]);
      expect((await c.query("select quantity from product_inventory where id = $1", [item.inventoryId])).rows[0].quantity).toBe(3);
      expect((await c.query("select status from products where id = $1", [gone.id])).rows[0].status).toBe("archived");
      const actions = (await c.query("select action, resource_id from audit_logs where actor_id = $1 and created_at = now()", [admin])).rows;
      expect(actions).toEqual(expect.arrayContaining([{ action: "product.price", resource_id: item.productId }, { action: "product.delete", resource_id: gone.id }]));
      expect(actions.filter((a) => a.action === "product.create")).toEqual([]);
    } finally {
      await c.query("rollback");
      c.release();
    }
  });

  it("answers the admin reports", async () => {
    const d = await one<{ d: Record<string, unknown> }>("select admin_dashboard(10) d");
    expect(d.d).toMatchObject({ orders: expect.any(Number), revenue: expect.any(Number) });
    expect(d.d.months).toHaveLength(6);
    const c = await one<{ d: { total: number; rows: { id: string }[] } }>("select admin_customers((select email from profiles where id = $1), 'all', 'spent', 20, 0) d", [anna]);
    expect(c.d.rows.map((r) => r.id)).toEqual([anna]);
  });

  it("keeps an error log that only the server can read and write", async () => {
    const code = `T${Date.now()}`;
    const log = "select log_error('api', 500, $1, '/api/test', 'It broke', $2)";
    try {
      await pool.query(log, [code, "ref-1"]);
      await pool.query(log, [code, "ref-2"]);
      // The same problem on the same day is one row with a counter and the latest reference.
      expect((await pool.query("select hits, request_id from error_log where code = $1", [code])).rows).toEqual([{ hits: 2, request_id: "ref-2" }]);
      for (const who of [null, anna, admin]) {
        expect((await as(who, "select 1 from error_log where code = $1", [code])).count).toBe(0);
        expect((await as(who, log, [code, "x"])).error).toContain("permission denied");
      }
    } finally {
      await pool.query("delete from error_log where code = $1", [code]);
    }
  });
});

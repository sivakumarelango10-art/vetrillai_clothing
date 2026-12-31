import pg from "pg";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

/* Local Supabase only, like commerce.test.ts. The row is put back afterwards. */
const url = process.env.TEST_DATABASE_URL ?? "";
const isLocal = /@(127\.0\.0\.1|localhost):/.test(url);

describe.skipIf(!isLocal)("Instagram sync record", () => {
  const pool = new pg.Pool({ connectionString: url, max: 12 });
  const claim = async (gap: number) => (await pool.query("select claim_instagram_sync($1) r", [gap])).rows[0].r as string;
  const reset = () => pool.query("update instagram_sync set running_since = null, attempted_at = null, not_before = null");
  beforeEach(reset);
  afterAll(async () => {
    await reset();
    await pool.end();
  });

  it("starts at 16,400 and holds one row", async () => {
    const { rows } = await pool.query("select follower_count, synced_at from instagram_sync");
    expect(rows).toEqual([{ follower_count: 16400, synced_at: null }]);
    await expect(pool.query("insert into instagram_sync (id) values (false)")).rejects.toThrow();
  });
  it("lets one of many simultaneous syncs start", async () => {
    const got = await Promise.all(Array.from({ length: 10 }, () => claim(0)));
    expect(got.filter((r) => r === "ok")).toHaveLength(1);
    expect(got.filter((r) => r === "running")).toHaveLength(9);
  });
  it("frees a sync that never finished, and keeps its distance and Instagram's pause", async () => {
    await pool.query("update instagram_sync set running_since = now() - interval '3 minutes'");
    expect(await claim(0)).toBe("ok");
    await pool.query("update instagram_sync set running_since = null");
    expect(await claim(60)).toBe("too_soon");
    await pool.query("update instagram_sync set not_before = now() + interval '1 hour'");
    expect(await claim(0)).toBe("rate_limited");
  });
  it("gives browsers no access at all", async () => {
    for (const role of ["anon", "authenticated"]) {
      const { rows } = await pool.query("select has_table_privilege($1, 'public.instagram_sync', 'select, insert, update, delete') t, has_function_privilege($1, 'public.claim_instagram_sync(integer)', 'execute') f", [role]);
      expect(rows[0], role).toEqual({ t: false, f: false });
    }
  });
});

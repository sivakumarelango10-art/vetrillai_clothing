import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({ claim: "ok", row: {} as Record<string, unknown>, saved: [] as Record<string, unknown>[], logged: [] as unknown[] }));
vi.mock("@/server/db", () => ({
  dbConfigured: () => true,
  notMigrated: () => false,
  supabaseSecret: () => "server-secret",
  must: (r: { data: unknown }) => r.data,
  serverDb: () => ({
    rpc: async (name: string) => ({ data: name === "claim_instagram_sync" ? db.claim : null, error: null }),
    from: () => ({
      select: () => ({ eq: () => ({ single: async () => ({ data: db.row, error: null }), maybeSingle: async () => ({ data: db.row, error: null }) }) }),
      update: (v: Record<string, unknown>) => ({ eq: async () => (db.saved.push(v), { error: null }) }),
    }),
  }),
}));
vi.mock("@/cms/content", () => ({ INSTAGRAM_TAG: "instagram", getContent: async () => ({ settings: { store: { instagram: "https://www.instagram.com/vetrillai_clothing?lqvp=x" } } }) }));
vi.mock("@/server/log", () => ({ newRequestId: () => "req", logError: async (e: { error: unknown }) => db.logged.push(String(e.error)) }));
vi.mock("@/server/announce", () => ({ announceContent: vi.fn() }));
vi.mock("@/server/rate-limit", () => ({ RateLimitError: class RateLimitError extends Error {} }));
vi.mock("@/server/session", () => {
  class UserError extends Error {}
  return { UserError, AuthError: class AuthError extends UserError {} };
});
vi.mock("@/cms/repository", () => ({ RepositoryError: class RepositoryError extends Error {} }));
vi.mock("next/cache", () => ({ revalidateTag: vi.fn() }));
vi.mock("next/server", () => ({ after: (run: () => unknown) => run() }));

import { revalidateTag } from "next/cache";
import { GET } from "@/app/api/cron/instagram/route";
import { formatFollowers, instagramHandle } from "@/lib/followers";
import { announceContent } from "@/server/announce";
import { instagramStatus, seal, syncFollowers, unseal } from "@/server/instagram";

const TOKEN = "IGAA-first-token";
const api = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>();
const refused = (code: number, status = 400) => async () => Response.json({ error: { message: `Malformed access token ${TOKEN}`, code } }, { status });
let me: () => Promise<Response>;
let renewal: () => Promise<Response>;

beforeEach(() => {
  vi.stubEnv("INSTAGRAM_ACCESS_TOKEN", TOKEN);
  vi.stubEnv("CRON_SECRET", "a-long-random-secret");
  Object.assign(db, { claim: "ok", saved: [], logged: [], row: { follower_count: 16400, status: "never", error: "", synced_at: null, attempted_at: null, running_since: null, token_cipher: "", token_source: "", token_expires_at: null } });
  me = async () => Response.json({ username: "vetrillai_clothing", followers_count: 16512 });
  renewal = async () => Response.json({ access_token: "IGAA-second-token", token_type: "bearer", expires_in: 5_184_000 });
  api.mockReset().mockImplementation((url) => (url.includes("/refresh_access_token") ? renewal() : me()));
  vi.stubGlobal("fetch", api);
  vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("the follower count in words", () => {
  it.each([[16400, "16.4K"], [16499, "16.4K"], [16500, "16.5K"], [17000, "17K"], [999, "999"], [1000, "1K"], [999_999, "999.9K"], [1_250_000, "1.2M"], [0, "0"]])("%i is %s", (n, text) => expect(formatFollowers(n)).toBe(text));
  it("knows the account of a profile address only", () => {
    expect(instagramHandle("https://www.instagram.com/Vetrillai_Clothing/?x=1")).toBe("vetrillai_clothing");
    for (const url of ["", "vetrillai", "https://instagram.com.evil.example/vetrillai_clothing", "https://www.instagram.com/"]) expect(instagramHandle(url)).toBe("");
  });
});

describe("syncing the followers", () => {
  it("saves what the official API says and renews the token, which is stored encrypted", async () => {
    expect(await syncFollowers(60)).toEqual({ state: "ok", followers: 16512, changed: true });
    const [url, init] = api.mock.calls[0];
    expect(url).toBe("https://graph.instagram.com/v27.0/me?fields=username,followers_count");
    expect(init?.headers).toEqual({ Authorization: `Bearer ${TOKEN}` });
    const [saved] = db.saved;
    expect(saved).toMatchObject({ follower_count: 16512, status: "ok", error: "", running_since: null, synced_at: expect.any(String) });
    expect(JSON.stringify(saved)).not.toMatch(/IGAA/);
    expect(unseal(String(saved.token_cipher))).toBe("IGAA-second-token");
  });

  it("goes on with the renewed token, until another one is set on the server", async () => {
    await syncFollowers(60);
    Object.assign(db.row, db.saved[0]);
    api.mockClear();
    await syncFollowers(60);
    expect(api).toHaveBeenCalledTimes(1);
    expect(api.mock.calls[0][1]?.headers).toEqual({ Authorization: "Bearer IGAA-second-token" });
    vi.stubEnv("INSTAGRAM_ACCESS_TOKEN", "IGAA-replaced");
    await syncFollowers(60);
    expect(api.mock.calls[1][1]?.headers).toEqual({ Authorization: "Bearer IGAA-replaced" });
  });

  it("reads the account inside a list as well, and a token too new to renew changes nothing", async () => {
    me = async () => Response.json({ data: [{ username: "vetrillai_clothing", followers_count: 16420 }] });
    renewal = refused(100);
    expect(await syncFollowers(60)).toEqual({ state: "ok", followers: 16420, changed: false });
    expect(db.saved[0]).not.toHaveProperty("token_cipher");
  });

  it.each([
    ["an expired token", refused(190), "expired"],
    ["too many requests", refused(4), "rate_limited"],
    ["a missing permission", refused(10, 403), "permission"],
    ["an outage", async () => new Response("down", { status: 503 }), "unavailable"],
    ["no connection", async () => Promise.reject(new TypeError("fetch failed")), "unavailable"],
    ["an answer without a count", async () => Response.json({ username: "vetrillai_clothing" }), "unexpected"],
    ["another account's token", async () => Response.json({ username: "somebody_else", followers_count: 5 }), "wrong_account"],
  ] as const)("keeps the last count after %s", async (_, answer, problem) => {
    me = answer;
    expect(await syncFollowers(60)).toMatchObject({ state: "failed", problem, message: expect.any(String) });
    const [saved] = db.saved;
    expect(saved).toMatchObject({ status: "failed", error_code: problem, running_since: null });
    expect(saved).not.toHaveProperty("follower_count");
    expect(saved).not.toHaveProperty("synced_at");
    expect("not_before" in saved).toBe(problem === "rate_limited");
    expect(JSON.stringify([saved, db.logged])).not.toContain(TOKEN);
  });

  it("asks Instagram nothing while a sync runs, too soon, or without a token", async () => {
    for (const reason of ["running", "too_soon", "rate_limited"]) {
      db.claim = reason;
      expect(await syncFollowers(60)).toEqual({ state: "skipped", reason });
    }
    vi.stubEnv("INSTAGRAM_ACCESS_TOKEN", "");
    expect(await syncFollowers(60)).toMatchObject({ state: "failed", problem: "not_connected" });
    expect(api).not.toHaveBeenCalled();
    expect(db.saved).toEqual([]);
  });

  it("tells the admin what is set up, never the token", async () => {
    await syncFollowers(60);
    Object.assign(db.row, db.saved[0]);
    const status = await instagramStatus();
    expect(status).toMatchObject({ ready: true, connected: true, scheduled: true, followers: 16512, problem: "" });
    expect(JSON.stringify(status)).not.toMatch(/IGAA|token_cipher|a-long-random/);
  });

  it("seals the same token differently each time and notices tampering", () => {
    const sealed = seal(TOKEN);
    expect(seal(TOKEN)).not.toBe(sealed);
    expect(() => unseal(`${sealed.slice(0, -4)}AAAA`)).toThrow();
  });
});

describe("GET /api/cron/instagram", () => {
  const get = (authorization?: string) => GET(new Request("http://localhost/api/cron/instagram", { headers: authorization ? { authorization } : {} }));

  it("needs the secret, also when none is set", async () => {
    for (const header of [undefined, "Bearer wrong", "a-long-random-secret"]) expect((await get(header)).status).toBe(401);
    vi.stubEnv("CRON_SECRET", "");
    for (const header of [undefined, "Bearer ", "Bearer undefined"]) expect((await get(header)).status).toBe(401);
    expect(api).not.toHaveBeenCalled();
  });
  it("refreshes the store only when the number reads differently", async () => {
    expect(await (await get("Bearer a-long-random-secret")).json()).toEqual({ state: "ok" });
    expect(revalidateTag).toHaveBeenCalledWith("instagram", { expire: 0 });
    expect(announceContent).toHaveBeenCalledTimes(1);
    db.row.follower_count = 16512;
    await get("Bearer a-long-random-secret");
    expect(announceContent).toHaveBeenCalledTimes(1);
  });
  it("reports a failed run, and a store that isn't connected yet as fine", async () => {
    me = refused(190);
    expect((await get("Bearer a-long-random-secret")).status).toBe(502);
    vi.stubEnv("INSTAGRAM_ACCESS_TOKEN", "");
    const res = await get("Bearer a-long-random-secret");
    expect([res.status, await res.json()]).toEqual([200, { state: "not_connected" }]);
  });
});

import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import sharp from "sharp";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { signSession, verifySession } from "@/cms/auth/session";
import { extensionFor, sniffType } from "@/cms/media";
import type { ContentRepository } from "@/cms/repository/types";
import { buildSeedContent } from "@/cms/seed";

describe("sessions", () => {
  beforeAll(() => {
    vi.stubEnv("ADMIN_SESSION_SECRET", "x".repeat(40));
    vi.stubEnv("ADMIN_EMAIL", "owner@example.com");
    vi.stubEnv("ADMIN_PASSWORD", "test-only");
  });
  afterAll(() => vi.unstubAllEnvs());

  it("accepts a signed token and refuses tampered, expired or missing ones", async () => {
    const token = await signSession({ sub: "e@example.com", role: "editor" });
    expect(await verifySession(token)).toMatchObject({ role: "editor" });
    const forged = `${Buffer.from(JSON.stringify({ sub: "e", role: "owner", exp: 9999999999 })).toString("base64url")}.${token.split(".")[1]}`;
    expect(await verifySession(forged)).toBeNull();
    expect(await verifySession(await signSession({ sub: "e", role: "owner" }, -10))).toBeNull();
    expect(await verifySession("nonsense")).toBeNull();
    expect(await verifySession(undefined)).toBeNull();
  });

  it("refuses everything when the secret changes", async () => {
    const token = await signSession({ sub: "e", role: "owner" });
    vi.stubEnv("ADMIN_SESSION_SECRET", "y".repeat(40));
    expect(await verifySession(token)).toBeNull();
    vi.stubEnv("ADMIN_SESSION_SECRET", "x".repeat(40));
  });
});

describe("file type detection", () => {
  it("goes by content, not by name", async () => {
    const image = sharp({ create: { width: 4, height: 4, channels: 3, background: "#fff" } });
    expect(sniffType(await image.clone().png().toBuffer())).toBe("image/png");
    expect(sniffType(await image.clone().jpeg().toBuffer())).toBe("image/jpeg");
    expect(sniffType(await image.clone().webp().toBuffer())).toBe("image/webp");
    expect(sniffType(await image.clone().avif().toBuffer())).toBe("image/avif");
    expect(sniffType(Buffer.from("<svg xmlns='http://www.w3.org/2000/svg'><script/></svg>"))).toBeNull();
    expect(sniffType(Buffer.from("<html><script>alert(1)</script></html>"))).toBeNull();
    expect(sniffType(Buffer.from("\0\0\0\x18ftypheic\0\0\0\0mif1heic", "latin1"))).toBeNull();
    expect(sniffType(Buffer.from("\0\0\0\x18ftypisom\0\0\0\0isomiso2", "latin1"))).toBe("video/mp4");
    expect(extensionFor("image/jpeg")).toBe("jpg");
  });
});

describe("file repository", () => {
  const cwd = process.cwd();
  const dir = mkdtempSync(path.join(os.tmpdir(), "vt-cms-"));
  let repo: ContentRepository;
  beforeAll(async () => {
    process.chdir(dir);
    vi.resetModules();
    const { FileRepository } = await import("@/cms/repository/file");
    repo = new FileRepository(true);
  });
  afterAll(() => {
    process.chdir(cwd);
    rmSync(dir, { recursive: true, force: true });
  });
  const named = (name: string) => {
    const c = structuredClone(buildSeedContent());
    c.settings.store.name = name;
    return c;
  };
  const publishedName = async () => (await repo.getPublished())?.content.settings.store.name;

  it("keeps drafts private until published, and keeps every version", async () => {
    const d1 = await repo.saveDraft(named("One"), "owner", 0);
    expect(await repo.getPublished()).toBeNull();
    const v1 = await repo.publish("owner", "first");
    await repo.saveDraft(named("Two"), "owner", d1.meta.revision);
    expect(await publishedName()).toBe("One");
    await repo.publish("owner", "second");
    expect(await publishedName()).toBe("Two");
    expect((await repo.listVersions()).map((v) => v.note)).toEqual(["second", "first"]);
    expect((await repo.getVersion(v1.id))?.content.settings.store.name).toBe("One");
  });

  it("refuses a stale save, and only one of two simultaneous saves wins", async () => {
    const rev = (await repo.getDraft())!.meta.revision;
    const results = await Promise.allSettled([repo.saveDraft(named("A"), "a", rev), repo.saveDraft(named("B"), "b", rev)]);
    expect(results.map((r) => r.status).sort()).toEqual(["fulfilled", "rejected"]);
    await expect(repo.saveDraft(named("C"), "c", rev)).rejects.toMatchObject({ code: "conflict" });
  });

  it("discard returns to the live version", async () => {
    expect((await repo.discardDraft("owner")).content.settings.store.name).toBe("Two");
  });

  it("stores uploads under a safe name and can't be walked out of its folder", async () => {
    const bytes = await sharp({ create: { width: 4, height: 4, channels: 3, background: "#fff" } }).png().toBuffer();
    const a = await repo.uploadMedia({ fileName: "../../evil.html", mime: "image/png", bytes, width: 4, height: 4, category: "homepage", folder: "", alt: "" }, "owner");
    expect(a.url).toMatch(/^\/[\w/-]+\.png$/);
    await repo.deleteMedia(a.id);
    expect(await repo.listMedia()).toEqual([]);
    expect(await repo.getVersion("../../package")).toBeNull();
  });

  it("keeps saving while other requests read the draft", async () => {
    let done = false;
    const readers = Array.from({ length: 12 }, async () => {
      while (!done) await repo.getDraft();
    });
    try {
      for (let i = 0; i < 25; i++) await repo.saveDraft(named(`Save ${i}`), "owner", (await repo.getDraft())!.meta.revision);
    } finally {
      done = true;
      await Promise.all(readers);
    }
    expect((await repo.getDraft())?.content.settings.store.name).toBe("Save 24");
    expect(readdirSync(path.join(dir, "content")).filter((f) => f.endsWith(".tmp"))).toEqual([]);
  }, 20_000);

  it("read-only mode refuses writes", async () => {
    const { FileRepository } = await import("@/cms/repository/file");
    await expect(new FileRepository(false).saveDraft(named("X"), "a", 0)).rejects.toMatchObject({ code: "read_only" });
  });
});

describe("supabase repository", () => {
  afterAll(() => vi.unstubAllGlobals());

  it("explains why a draft can't be discarded before the first publish, without calling the database function", async () => {
    const { SupabaseRepository } = await import("@/cms/repository/supabase");
    const fetchMock = vi.fn<(url: string) => Promise<Response>>(async () => new Response("[]"));
    vi.stubGlobal("fetch", fetchMock);
    await expect(new SupabaseRepository("https://db.test", "key").discardDraft("owner")).rejects.toMatchObject({ message: "There is no published version to revert to." });
    expect(fetchMock.mock.calls.some(([url]) => url.includes("cms_discard_draft"))).toBe(false);
  });
});

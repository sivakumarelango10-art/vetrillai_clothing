import { describe, expect, it, vi } from "vitest";
import { z } from "zod";

vi.mock("next/server", () => ({ after: (run: () => unknown) => void run() }));
const { ERRORS, errorInfo } = await import("@/lib/errors");
const { redact, logError } = await import("@/server/log");
const { classify, toFailure } = await import("@/server/failure");
const { apiError, apiFailure, notAllowed } = await import("@/server/http");
const { AuthError, UserError } = await import("@/server/session");
const { RateLimitError } = await import("@/server/rate-limit");
const { RepositoryError } = await import("@/cms/repository");
const { serviceError } = await import("@/server/db");

describe("error answers", () => {
  it("cover every status the site can meet, each with its own code and plain words", () => {
    const wanted = [400, 401, 403, 404, 405, 408, 409, 410, 413, 415, 422, 423, 429, 500, 501, 502, 503, 504];
    expect(Object.keys(ERRORS).map(Number)).toEqual(wanted);
    expect(new Set(Object.values(ERRORS).map((e) => e.code)).size).toBe(wanted.length);
    expect(errorInfo(599)).toBe(ERRORS[500]);
    expect(errorInfo(418)).toBe(ERRORS[400]);
  });
  it("have one shape in the API", async () => {
    const res = apiError(403);
    expect(res.status).toBe(403);
    const body = await res.json();
    expect(body).toEqual({ success: false, error: { code: "ACCESS_DENIED", message: ERRORS[403].message, status: 403, requestId: expect.stringMatching(/^[0-9a-f]{8}$/) } });
    expect(res.headers.get("x-request-id")).toBe(body.error.requestId);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(notAllowed("POST")().headers.get("allow")).toBe("POST");
  });
  it("map what was thrown to the right status", () => {
    const of = (e: unknown) => classify(e).status;
    expect(of(new AuthError("Sign in"))).toBe(401);
    expect(of(new AuthError("No", 403))).toBe(403);
    expect(of(new RateLimitError(60))).toBe(429);
    expect(of(new UserError("Sold out"))).toBe(400);
    expect(of(new RepositoryError("Changed", "conflict"))).toBe(409);
    expect(of(new RepositoryError("Missing", "not_found"))).toBe(404);
    expect(of(z.string().safeParse(1).error)).toBe(422);
    expect(of(new Error("quote: TypeError: fetch failed"))).toBe(503);
    expect(of(new DOMException("The operation was aborted due to timeout", "TimeoutError"))).toBe(504);
    expect(of(new Error("anything else"))).toBe(500);
  });
  it("never tell the visitor what broke inside", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const secret = new Error('relation "public.orders" does not exist at postgresql://postgres:hunter2@db.example.com');
    expect(JSON.stringify(toFailure("api", "/api/x", secret))).not.toMatch(/orders|postgres|hunter2/);
    expect(await apiFailure("/api/x", secret).text()).not.toMatch(/orders|postgres|hunter2/);
  });
  it("mark an outage for the error page without its text", () => {
    expect((serviceError("profile", "TypeError: fetch failed") as Error & { digest?: string }).digest).toMatch(/^503-/);
    expect(serviceError("profile", "permission denied")).not.toHaveProperty("digest");
  });
});

describe("the error log", () => {
  it("hides secrets and personal data", () => {
    const line = redact("login failed for buyer@example.com password=Secret123 Bearer abc.def key sb_secret_abcdef123456 jwt eyJhbGciOi.eyJzdWIi.sig phone +91 98765 43210 url https://u:p@host/x?token=1&a=2");
    expect(line).not.toMatch(/buyer@|Secret123|abc\.def|abcdef123456|eyJhbG|98765|u:p@|token=1/);
  });
  it("can't be faked with line breaks or hidden characters", () => {
    expect(redact('real\n{"level":"error"}\r\u202Efake\u0000')).toBe('real {"level":"error"} fake');
    expect(redact("x".repeat(5000))).toHaveLength(300);
  });
  it("writes one line and returns the reference, also without a database", async () => {
    const out = vi.spyOn(console, "error").mockImplementation(() => {});
    out.mockClear();
    expect(await logError({ source: "api", status: 500, code: "INTERNAL_ERROR", route: "/api/x", error: new Error("a\nb"), requestId: "ref12345" })).toBe("ref12345");
    expect(out).toHaveBeenCalledTimes(1);
    expect(String(out.mock.calls[0][0])).not.toContain("\n");
  });
});

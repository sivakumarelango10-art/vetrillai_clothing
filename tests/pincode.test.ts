import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/server/session", () => {
  class UserError extends Error {}
  return { UserError, AuthError: class AuthError extends UserError {} };
});
vi.mock("@/cms/repository", () => ({ RepositoryError: class RepositoryError extends Error {} }));
vi.mock("@/server/rate-limit", () => ({ rateLimit: vi.fn(), RateLimitError: class RateLimitError extends Error {} }));
vi.mock("@/server/log", () => ({ newRequestId: () => "req", logError: vi.fn() }));
vi.mock("next/server", () => ({ after: vi.fn() }));

import { GET } from "@/app/api/pincode/[pin]/route";
import { INDIAN_STATES, placeOf } from "@/lib/pincode";

const office = (District: string, State: string) => ({ District, State });

describe("the place of a PIN code", () => {
  it.each([
    ["Chennai", "Tamil Nadu", "Tamil Nadu"],
    ["Raipur", "Chattisgarh", "Chhattisgarh"],
    ["Pondicherry", "Pondicherry", "Puducherry"],
    ["South Andaman", "Andaman & Nicobar", "Andaman and Nicobar Islands"],
    ["Srinagar", "Jammu & Kashmir", "Jammu and Kashmir"],
    ["Leh", "Jammu & Kashmir", "Ladakh"],
    ["Daman", "Daman & Diu", "Dadra and Nagar Haveli and Daman and Diu"],
  ])("%s, %s is in %s", (district, state, ours) => {
    expect(placeOf([office(district, state)])).toEqual({ district, state: ours });
    expect(INDIAN_STATES).toContain(ours);
  });
  it("takes the district and state most post offices are in", () => {
    expect(placeOf([office("Valsad", "Gujarat"), office("Dadra & Nagar Haveli", "Dadra & Nagar Haveli"), office("Dadra & Nagar Haveli", "Dadra & Nagar Haveli")])?.state).toMatch(/^Dadra/);
  });
  it("leaves an unknown state empty and an empty list without a place", () => {
    expect(placeOf([office("Somewhere", "Atlantis")])).toEqual({ district: "Somewhere", state: "" });
    expect(placeOf([])).toBeNull();
  });
});

describe("GET /api/pincode", () => {
  const get = (pin: string) => GET(new Request("http://localhost"), { params: Promise.resolve({ pin }) });
  const directory = vi.fn();
  beforeEach(() => vi.stubGlobal("fetch", directory.mockReset()));
  afterEach(() => vi.unstubAllGlobals());

  it("answers with the place and lets it be cached", async () => {
    directory.mockResolvedValue(Response.json([{ Status: "Success", PostOffice: [office("Chennai", "Tamil Nadu")] }]));
    const res = await get("600001");
    expect(await res.json()).toEqual({ place: { district: "Chennai", state: "Tamil Nadu" } });
    expect(res.headers.get("cache-control")).toContain("s-maxage");
  });
  it("has no place for an unknown code", async () => {
    directory.mockResolvedValue(Response.json([{ Status: "Error", PostOffice: null }]));
    expect(await (await get("999999")).json()).toEqual({ place: null });
  });
  it("never passes on anything but six digits", async () => {
    for (const pin of ["", "012345", "60000", "../x", "600001/x"]) expect((await get(pin)).status).toBe(400);
    expect(directory).not.toHaveBeenCalled();
  });
  it("fails without caching when the directory is down or answers nonsense", async () => {
    for (const answer of [() => Promise.reject(new Error("down")), () => Promise.resolve(new Response("busy", { status: 503 })), () => Promise.resolve(Response.json({ odd: 1 }))]) {
      directory.mockImplementationOnce(answer);
      const res = await get("600001");
      expect(res.status).toBeGreaterThanOrEqual(500);
      expect(res.headers.get("cache-control")).toBe("no-store");
    }
  });
});

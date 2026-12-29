// The live server runs on UTC; the store and its customers are in India.
process.env.TZ = "UTC";
import { describe, expect, it } from "vitest";
import { formatDate, formatDateTime, fromStoreTime, storeDay, storeTime } from "@/lib/format";

describe("dates are shown in Indian time wherever the page is made", () => {
  const oneAm = "2026-12-04T19:30:00Z"; // 1:00 am on 5 December in India
  it("runs on UTC, like the live server", () => expect(new Date(oneAm).getHours()).toBe(19));
  it("shows the day and the time in India", () => {
    expect(formatDate(oneAm)).toBe("5 Dec 2026");
    expect(formatDateTime(oneAm)).toMatch(/^5 Dec 2026, 1:00/);
    expect(formatDateTime("")).toBe("—");
    expect(storeDay(oneAm)).toBe("2026-12-05");
  });
  it("reads a date field back as the same moment", () => {
    expect(storeTime(oneAm)).toBe("2026-12-05T01:00");
    expect(fromStoreTime("2026-12-05T01:00")).toBe("2026-12-04T19:30:00.000Z");
    expect(storeTime("")).toBe("");
    expect(storeTime("not a date")).toBe("");
    expect(fromStoreTime("")).toBe("");
  });
});

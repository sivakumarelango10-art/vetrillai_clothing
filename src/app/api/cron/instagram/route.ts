import { createHash, timingSafeEqual } from "node:crypto";
import { revalidateTag } from "next/cache";
import { after } from "next/server";
import { INSTAGRAM_TAG } from "@/cms/content";
import { announceContent } from "@/server/announce";
import { apiError, apiFailure, notAllowed } from "@/server/http";
import { syncFollowers } from "@/server/instagram";

/* Called by the schedule in vercel.json. Vercel sends CRON_SECRET along; without it nobody can start a sync here. */

const digest = (v: string) => createHash("sha256").update(v).digest();
const allowed = (header: string | null) => {
  const secret = process.env.CRON_SECRET;
  return Boolean(secret) && timingSafeEqual(digest(header ?? ""), digest(`Bearer ${secret}`));
};

export async function GET(request: Request) {
  if (!allowed(request.headers.get("authorization"))) return apiError(401);
  try {
    // An hour apart at least: a schedule can deliver the same run twice.
    const result = await syncFollowers(3600);
    if (result.state === "ok" && result.changed) {
      revalidateTag(INSTAGRAM_TAG, { expire: 0 });
      // Not before the answer is out: that is when the old count leaves the cache.
      after(announceContent);
    }
    // A failed run is marked as failed in Vercel's history too. Not being connected yet is no failure.
    if (result.state === "failed" && result.problem !== "not_connected") return apiError(502, result.message);
    return Response.json({ state: result.state === "failed" ? result.problem : result.state }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return apiFailure("/api/cron/instagram", e);
  }
}

const refuse = notAllowed("GET");
export { refuse as DELETE, refuse as PATCH, refuse as POST, refuse as PUT };

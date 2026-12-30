import { z } from "zod";
import { PINCODE, placeOf } from "@/lib/pincode";
import { apiError, apiFailure, notAllowed } from "@/server/http";
import { rateLimit } from "@/server/rate-limit";

/*
 * District and state of a PIN code, from India Post's public directory. Only the six digits are sent there.
 * Answers are the same for everybody, so browsers and the CDN keep them.
 */
const answerSchema = z.tuple([z.object({ Status: z.string(), PostOffice: z.array(z.object({ District: z.string(), State: z.string() })).nullable() })]);

export async function GET(_req: Request, ctx: { params: Promise<{ pin: string }> }) {
  const { pin } = await ctx.params;
  if (!PINCODE.test(pin)) return apiError(400, "Enter a valid 6-digit PIN code");
  try {
    await rateLimit("pincode");
    const res = await fetch(`https://api.postalpincode.in/pincode/${pin}`, { signal: AbortSignal.timeout(6000) });
    if (!res.ok) throw new Error(`PIN code directory answered ${res.status}`);
    const answer = answerSchema.safeParse(await res.json());
    if (!answer.success) throw new Error("PIN code directory sent an answer we can't read");
    // "Error" also stands for a problem on their side, so an unknown code is only kept for an hour.
    const place = placeOf(answer.data[0].PostOffice ?? []);
    return Response.json({ place }, { headers: { "Cache-Control": place ? "public, max-age=86400, s-maxage=2592000" : "public, max-age=3600" } });
  } catch (e) {
    return apiFailure("/api/pincode", e);
  }
}

const refuse = notAllowed("GET");
export { refuse as DELETE, refuse as PATCH, refuse as POST, refuse as PUT };

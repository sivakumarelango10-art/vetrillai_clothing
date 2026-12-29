import { adminGate } from "@/server/admin-gate";
import { ADMIN_READS, type ReadName } from "@/server/admin-reads";
import { apiError, apiFailure, fromAnotherSite, notAllowed } from "@/server/http";

/*
 * What the admin panel reads (src/server/admin-reads.ts). POST although nothing changes: searches hold names and
 * email addresses, which must not end up in addresses and access logs.
 */

export const GET = notAllowed("POST");
export const PUT = GET;
export const PATCH = GET;
export const DELETE = GET;

export async function POST(request: Request, { params }: RouteContext<"/api/admin/[name]">) {
  const { name } = await params;
  const known = Object.hasOwn(ADMIN_READS, name);
  try {
    if (fromAnotherSite(request)) return apiError(403);
    // Checked for unknown names too, so a stranger can't find out which ones exist.
    const read = known ? ADMIN_READS[name as ReadName] : null;
    await adminGate(read?.section);
    if (!read) return apiError(404, "There is nothing at this address.");
    const input = read.input.parse(await request.json().catch(() => undefined));
    // Each entry pairs its own input with its own function; TypeScript only sees the list of all of them.
    const data = await (read.run as (v: unknown) => Promise<unknown>)(input);
    return Response.json({ data }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return apiFailure(known ? `/api/admin/${name}` : "/api/admin", e);
  }
}

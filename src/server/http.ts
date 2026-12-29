import "server-only";
import { errorInfo, type ApiErrorBody, type ErrorStatus } from "@/lib/errors";
import { toFailure } from "./failure";
import { newRequestId } from "./log";

/** Every failed API answer has the same shape. */
export function apiError(status: ErrorStatus | 411, message = errorInfo(status).message, extra: { code?: string; requestId?: string; headers?: Record<string, string> } = {}) {
  const requestId = extra.requestId ?? newRequestId();
  const body: ApiErrorBody = { success: false, error: { code: extra.code ?? errorInfo(status).code, message, status, requestId } };
  return Response.json(body, { status, headers: { "Cache-Control": "no-store", "X-Request-Id": requestId, ...extra.headers } });
}

/** For the catch of a route handler. */
export function apiFailure(route: string, e: unknown) {
  const f = toFailure("api", route, e);
  return apiError(f.status as ErrorStatus, f.message, { code: f.code, requestId: f.requestId, headers: f.retryAfter ? { "Retry-After": String(f.retryAfter) } : undefined });
}

/** The session cookie is SameSite=Lax; this also refuses anything another site sends along with it. */
export function fromAnotherSite(request: Request) {
  const origin = request.headers.get("origin");
  return origin !== null && (!URL.canParse(origin) || new URL(origin).host !== request.headers.get("host"));
}

/** For the methods a route doesn't have; without it Next.js sends an empty page. */
export const notAllowed = (allow: string) => () => apiError(405, undefined, { headers: { Allow: allow } });

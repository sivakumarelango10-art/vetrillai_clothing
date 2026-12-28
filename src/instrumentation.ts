import type { Instrumentation } from "next";

/** Everything that fails while a page, route or the proxy runs ends up in the error log. */
export const onRequestError: Instrumentation.onRequestError = async (error, _request, context) => {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { logError } = await import("./server/log");
  const { errorInfo } = await import("./lib/errors");
  const digest = typeof error === "object" && error !== null && "digest" in error ? String(error.digest) : undefined;
  const status = Number(/^(50[34])-/.exec(digest ?? "")?.[1] ?? 500);
  // The route pattern, not the address: addresses hold ids and search words.
  await logError({ source: context.routeType === "render" || context.routeType === "proxy" ? "page" : context.routeType === "route" ? "api" : "action", status, code: errorInfo(status).code, route: context.routePath, error, requestId: digest });
};

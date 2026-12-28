import "server-only";
import { after } from "next/server";
import { z } from "zod";
import { RepositoryError } from "@/cms/repository";
import { errorInfo } from "@/lib/errors";
import { outageStatus } from "./db";
import { logError, newRequestId, type LogSource } from "./log";
import { RateLimitError } from "./rate-limit";
import { AuthError, UserError } from "./session";

export interface Failure {
  status: number;
  code: string;
  /** Safe to show to the visitor. */
  message: string;
  requestId: string;
  retryAfter?: number;
}

/** Turns anything that was thrown into a status and a message for the visitor. */
export function classify(e: unknown): Omit<Failure, "requestId"> {
  if (e instanceof RateLimitError) return { status: 429, code: errorInfo(429).code, message: e.message, retryAfter: e.retryAfter };
  if (e instanceof AuthError) return { status: e.status, code: errorInfo(e.status).code, message: e.message };
  if (e instanceof RepositoryError) {
    const status = e.code === "conflict" || e.code === "read_only" ? 409 : e.code === "not_found" ? 404 : e.code === "storage" ? 502 : 422;
    return { status, code: errorInfo(status).code, message: e.message };
  }
  if (e instanceof UserError) return { status: 400, code: errorInfo(400).code, message: e.message };
  if (e instanceof z.ZodError) return { status: 422, code: errorInfo(422).code, message: e.issues[0]?.message ?? "Please check the form and try again." };
  const status = outageStatus(e instanceof Error ? `${e.name} ${e.message} ${e.cause instanceof Error ? e.cause.message : ""}` : "") ?? 500;
  return { status, code: errorInfo(status).code, message: status === 500 ? "Something went wrong on our side. Please try again." : errorInfo(status).message };
}

/** Classifies an error and records the ones an administrator should know about, after the visitor has their answer. */
export function toFailure(source: LogSource, route: string, e: unknown): Failure {
  const requestId = newRequestId();
  const failure = { ...classify(e), requestId };
  if (failure.status >= 500 || [401, 403, 429].includes(failure.status)) after(() => logError({ source, route, status: failure.status, code: failure.code, error: e, requestId }));
  return failure;
}

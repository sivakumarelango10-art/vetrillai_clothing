import "server-only";
import { serverDb } from "./db";
import { logError } from "./log";

/** Tells open store pages to fetch the content again. They would otherwise show the change on the next visit. */
export async function announceContent() {
  const { error } = await serverDb().rpc("announce_content");
  if (error) await logError({ source: "action", route: "announce_content", status: 502, code: "BAD_GATEWAY", error: error.message });
}

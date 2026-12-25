import "server-only";
import { unstable_rethrow } from "next/navigation";
import { z } from "zod";
import { RepositoryError } from "@/cms/repository";
import type { ActionResult } from "@/types";
import { UserError } from "./session";

/** Runs a server action: expected problems become a message, anything else is logged and stays private. */
export async function action<T>(name: string, run: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    return { ok: true, data: await run() };
  } catch (e) {
    unstable_rethrow(e);
    if (e instanceof UserError || e instanceof RepositoryError) return { ok: false, error: e.message };
    if (e instanceof z.ZodError) return { ok: false, error: e.issues[0]?.message ?? "Please check the form and try again." };
    console.error(`[${name}] failed`, e);
    return { ok: false, error: "Something went wrong on our side. Please try again." };
  }
}

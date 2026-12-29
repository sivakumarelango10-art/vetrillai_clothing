import "server-only";
import type { AdminSection } from "@/lib/admin-sections";
import { dbConfigured } from "./db";
import { rateLimit } from "./rate-limit";
import { requireAdmin, UserError } from "./session";

/** The one door to all admin work, reads and changes alike: session, role, section and rate limit, checked side by side. */
export const adminGate = (section?: AdminSection) => requireAdmin(section, (id) => rateLimit("admin", id));

export function needStoreDb() {
  if (!dbConfigured()) throw new UserError("Set SUPABASE_SECRET_KEY on this server to use orders, customers and stock.");
}

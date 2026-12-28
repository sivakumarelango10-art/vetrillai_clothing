import type { Role } from "@/types";

/*
 * Admin sections a developer can hide from administrators. The name is the address after /admin/.
 * Dashboard, Analytics, Products and Customers aren't listed: they can never be hidden
 * (the database refuses them too, see supabase/migrations/0005_developer_role.sql).
 */
export const HIDEABLE_SECTIONS = [
  "badges", "categories", "collections", "inventory", "orders", "reviews", "messages",
  "website/homepage", "website/pages", "website/header", "website/footer", "website/design", "website/media", "website/preview", "website/versions",
  "marketing/campaigns", "marketing/coupons", "marketing/banners", "marketing/announcements",
  "content/testimonials", "content/social", "content/faq", "content/policies",
  "settings/store", "settings/general", "settings/seo", "settings/shipping", "settings/payments", "settings/errors", "settings/account",
] as const;
export type AdminSection = (typeof HIDEABLE_SECTIONS)[number];

/** The screen where a developer turns sections off and on. */
export const DEVELOPER_SCREEN = "/admin/developer";

/** People who may open the admin panel. */
export const isStaff = (role: Role) => role === "admin" || role === "developer";

/** The section an admin address belongs to, or null when that screen can't be hidden. */
export function sectionOf(href: string): AdminSection | null {
  const path = href.split(/[?#]/)[0].replace(/\/+$/, "");
  return HIDEABLE_SECTIONS.find((s) => path === `/admin/${s}` || path.startsWith(`/admin/${s}/`)) ?? null;
}

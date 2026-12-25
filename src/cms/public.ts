import type { SiteContent } from "./schema";

/**
 * The subset of CMS content that is safe to send to the browser.
 * Coupon codes and internal campaign notes stay on the server
 * (coupons are validated by a server action).
 */
export function toPublicContent(content: SiteContent): SiteContent {
  return {
    ...content,
    marketing: { campaigns: [], coupons: [] },
  };
}

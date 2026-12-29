import type { StorefrontContent } from "./storefront-view";

/**
 * The subset of CMS content that is safe to send to the browser.
 * Coupon codes and internal campaign notes stay on the server
 * (coupons are validated by a server action).
 */
export function toPublicContent(content: StorefrontContent): StorefrontContent {
  return {
    ...content,
    marketing: { campaigns: [], coupons: [] },
  };
}

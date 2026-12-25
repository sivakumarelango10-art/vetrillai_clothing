import { deriveStock } from "./catalog";
import type { Campaign, SiteContent } from "./schema";

/*
 * Turns a CMS document into what a storefront visitor may see at a moment in
 * time: publishing status, visibility switches, schedules and campaigns.
 * Pure, so the server and the admin's live preview share it.
 */

export function inWindow(w: { startsAt: string; endsAt: string }, now: number) {
  if (w.startsAt && Date.parse(w.startsAt) > now) return false;
  if (w.endsAt && Date.parse(w.endsAt) <= now) return false;
  return true;
}

/** "Mark products as new for N days" from the badge settings. */
const isRecent = (createdAt: string, days: number, now: number) => days > 0 && now - Date.parse(createdAt) < days * 86400000;

export const isCampaignLive = (c: Campaign, now: number) => c.enabled && inWindow(c, now);

export type CampaignStatus = "live" | "scheduled" | "ended" | "paused";
export function campaignStatus(c: Campaign, now: number): CampaignStatus {
  if (!c.enabled) return "paused";
  if (c.endsAt && Date.parse(c.endsAt) <= now) return "ended";
  if (c.startsAt && Date.parse(c.startsAt) > now) return "scheduled";
  return "live";
}

/** Where a campaign's announcement links to. */
export function campaignHref(c: Campaign) {
  if (c.landingPage) return `/p/${c.landingPage}`;
  if (c.collection) return `/collections/${c.collection}`;
  return "";
}

/** True when `match` picks out campaigns that control something and none of them is running. */
function heldBack(campaigns: Campaign[], now: number, match: (c: Campaign) => boolean) {
  const controlling = campaigns.filter(match);
  return controlling.length > 0 && !controlling.some((c) => isCampaignLive(c, now));
}

/** A coupon attached to campaigns only works while one of them is live. */
export function couponHeldBack(campaigns: Campaign[], code: string, now: number) {
  return heldBack(campaigns, now, (c) => c.couponCode === code);
}

export function forStorefront(content: SiteContent, { preview, now }: { preview: boolean; now: number }): SiteContent {
  const threshold = content.badges.lowStockThreshold;
  const campaigns = content.marketing.campaigns;
  const products = content.catalog.products
    .filter((p) => preview || (p.status === "published" && (!p.publishAt || Date.parse(p.publishAt) <= now)))
    .map((p) => deriveStock({ ...p, isNewArrival: p.isNewArrival || isRecent(p.createdAt, content.badges.autoNewDays, now) }, threshold));
  const liveIds = new Set(products.map((p) => p.id));
  const bar = content.header.announcementBar;
  const campaignMessages = campaigns
    .filter((c) => c.announcementText && isCampaignLive(c, now))
    .map((c) => ({ id: `campaign_${c.id}`.slice(0, 80), text: c.announcementText, href: campaignHref(c), startsAt: c.startsAt, endsAt: c.endsAt }));

  return {
    ...content,
    header: {
      ...content.header,
      navigation: content.header.navigation.filter((n) => n.visible),
      announcementBar: { ...bar, messages: [...campaignMessages, ...bar.messages.filter((m) => inWindow(m, now))] },
    },
    // Admins see hidden and scheduled pages/sections' schedules in preview; visitors never receive them.
    pages: content.pages
      .filter((p) => preview || (p.visible && !heldBack(campaigns, now, (c) => c.landingPage === p.slug)))
      .map((p) => ({ ...p, sections: p.sections.filter((s) => s.visible && (preview || (inWindow(s, now) && !heldBack(campaigns, now, (c) => c.sectionId === s.id)))) })),
    catalog: {
      products,
      categories: content.catalog.categories.filter((c) => preview || c.visible),
      collections: content.catalog.collections.filter((c) => preview || c.visible).map((c) => ({ ...c, productIds: c.productIds.filter((id) => liveIds.has(id)) })),
    },
    library: {
      ...content.library,
      testimonials: content.library.testimonials.filter((t) => t.visible),
      social: content.library.social.filter((s) => s.visible),
    },
  };
}

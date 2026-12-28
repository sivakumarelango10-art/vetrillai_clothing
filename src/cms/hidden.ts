import type { AdminSection } from "@/lib/admin-sections";
import { BANNER_TYPES, type CmsPage, type SiteContent } from "./schema";

/**
 * What an administrator may save while some sections are hidden from them: `next`, with everything that
 * belongs to a hidden section put back to how it is in `stored`. The parts another, visible screen
 * is responsible for still go through: a deleted product leaves its lists, the product editor sets
 * collections, Promotional banners shows and hides banners, and Coupons renames a campaign's code.
 */
export function keepHidden(next: SiteContent, stored: SiteContent, hidden: ReadonlySet<AdminSection>): SiteContent {
  if (!hidden.size) return next;
  const off = (s: AdminSection) => hidden.has(s);
  const pick = <T>(s: AdminSection, mine: T, theirs: T) => (off(s) ? theirs : mine);

  const left = new Set(next.catalog.products.map((p) => p.id));
  const deleted = new Set(stored.catalog.products.map((p) => p.id).filter((id) => !left.has(id)));
  const shown = new Map(next.pages.flatMap((p) => p.sections.map((s) => [s.id, s.visible] as const)));
  const keepPage = (page: CmsPage): CmsPage => ({
    ...page,
    sections: page.sections.map((s) => {
      const visible = !off("marketing/banners") && BANNER_TYPES.includes(s.type) ? (shown.get(s.id) ?? s.visible) : s.visible;
      if (s.type !== "products") return { ...s, visible };
      return { ...s, visible, settings: { ...s.settings, productIds: s.settings.productIds.filter((id) => !deleted.has(id)) } };
    }),
  });
  const isHome = (p: CmsPage) => p.kind === "home";
  const home = off("website/homepage") ? stored.pages.filter(isHome).map(keepPage) : next.pages.filter(isHome);
  const others = off("website/pages") ? stored.pages.filter((p) => !isHome(p)).map(keepPage) : next.pages.filter((p) => !isHome(p));

  const header = pick("website/header", next.header, stored.header);
  const theme = pick("website/design", next.theme, stored.theme);
  // The store effects are on two screens; either one being open is enough.
  const effects = off("settings/general") && off("website/design") ? stored.theme.layout : next.theme.layout;
  const { commerce } = next.settings;
  const before = stored.settings.commerce;
  return {
    ...next,
    pages: off("website/homepage") || off("website/pages") ? [...home, ...others] : next.pages,
    header: { ...header, announcementBar: pick("marketing/announcements", next.header.announcementBar, stored.header.announcementBar) },
    footer: pick("website/footer", next.footer, stored.footer),
    theme: { ...theme, layout: { ...theme.layout, introAnimation: effects.introAnimation, customCursor: effects.customCursor, grain: effects.grain } },
    badges: pick("badges", next.badges, stored.badges),
    catalog: {
      ...next.catalog,
      categories: pick("categories", next.catalog.categories, stored.catalog.categories),
      collections: off("collections")
        ? stored.catalog.collections.map((c) => ({ ...c, productIds: next.catalog.collections.find((x) => x.slug === c.slug)?.productIds ?? c.productIds }))
        : next.catalog.collections,
    },
    marketing: {
      coupons: pick("marketing/coupons", next.marketing.coupons, stored.marketing.coupons),
      campaigns: off("marketing/campaigns")
        ? stored.marketing.campaigns.map((c) => ({ ...c, couponCode: off("marketing/coupons") ? c.couponCode : (next.marketing.campaigns.find((x) => x.id === c.id)?.couponCode ?? c.couponCode) }))
        : next.marketing.campaigns,
    },
    library: {
      testimonials: pick("content/testimonials", next.library.testimonials, stored.library.testimonials),
      social: pick("content/social", next.library.social, stored.library.social),
      faq: pick("content/faq", next.library.faq, stored.library.faq),
      policies: pick("content/policies", next.library.policies, stored.library.policies),
    },
    settings: {
      store: pick("settings/store", next.settings.store, stored.settings.store),
      seo: pick("settings/seo", next.settings.seo, stored.settings.seo),
      payments: pick("settings/payments", next.settings.payments, stored.settings.payments),
      commerce: {
        ...commerce,
        dispatchText: pick("settings/general", commerce.dispatchText, before.dispatchText),
        shippingFee: pick("settings/shipping", commerce.shippingFee, before.shippingFee),
        freeShippingThreshold: pick("settings/shipping", commerce.freeShippingThreshold, before.freeShippingThreshold),
        priorityFee: pick("settings/shipping", commerce.priorityFee, before.priorityFee),
        codEnabled: pick("settings/payments", commerce.codEnabled, before.codEnabled),
        codFee: pick("settings/payments", commerce.codFee, before.codFee),
      },
    },
  };
}

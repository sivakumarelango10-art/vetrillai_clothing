# Vetrillai Clothing — Storefront & Admin (Frontend)

Premium fashion e-commerce frontend for **Vetrillai Clothing** — *Wear Your Story*.
Built with Next.js 16 (App Router, Cache Components), React 19, TypeScript, Tailwind CSS v4,
shadcn/ui (Base UI), Motion, Zustand, React Hook Form + Zod, Sonner and `next/image`.

> Brand spelling follows the official logo and Instagram handle: **VETRILLAI** (`@vetrillai_clothing`).

## Run locally

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # production build
npm start          # serve the production build
npm run lint
```

## Project structure

```
public/assets/
  logo/          official logo + derived wordmark/emblem (transparent PNGs)
  products/      one folder per product, 1200×1600 WebP (3:4)
  banners/       1920×1080 campaign banners
  collections/   square detail crops
  campaigns/     Instagram reel covers
src/
  app/
    (store)/     storefront: home, shop, product/[slug], collections/[slug], cart, wishlist,
                 checkout, account/*, about, contact, faq, policies
    (auth)/      login, register, forgot-password, reset-password
    admin/       dashboard, analytics, products (+new, [id]), categories, inventory,
                 orders, customers, coupons, settings
  components/    ui (shadcn) · layout · motion · home · product · shop · cart · checkout ·
                 account · admin · forms · shared
  constants/     site config, navigation, announcements
  data/          mock catalogue, content, admin data, policies
  hooks/         use-media-query, use-overlay (scroll lock, escape, focus trap)
  lib/           utils, formatting, pricing
  services/      products, commerce, auth — the ONLY layer that touches data
  stores/        zustand: cart, wishlist/recently-viewed, ui/session, admin
  types/         domain types (mirror future Supabase tables)
```

## Design system

Tokens live in `src/app/globals.css` (`@theme`), shared components in `src/components/shared`.

| Area | Standard |
| --- | --- |
| Colours | Ivory `#f7f3ec` (page), Paper `#fbf9f5` (cards), Sand `#ede6da`, Beige `#c8b595`, Ink `#161513` (text/primary), Olive `#3b4426` (brand accent from the logo), Clay `#a4643f` (sale/alerts), Taupe `#8c8173` (secondary text) |
| Display / headings | Cormorant Garamond 500 — `.display-xl`, `.display-lg`, `.display-md`, `.heading-sm`, `.product-name` (fluid `clamp()` sizes) |
| Body / UI | Manrope — body 15px (`.body-md`), 16–17px (`.body-lg`), captions 12px; nav `.nav-link` 12px/600/0.14em; eyebrows `.eyebrow` 11px/600/0.18em; prices `.price` 600 tabular |
| Minimum sizes | UI text ≥ 11px; form inputs 16px on phones (prevents iOS zoom); tap targets ≥ 40–44px |
| Radius | 0–4px (`--radius: .25rem`); pills for segmented controls |
| Buttons | `LuxeButton` / `LuxeLink`: primary (ink), olive, outline, light, ghostLight, link — sizes sm 40px, md 48px, lg 56px |
| Inputs | `Field` / `SelectField`: 52px, label above, inline error with `role="alert"` |
| Badges | `ProductBadges`: Out of stock › Sale −% › Limited edition › Exclusive › New arrival › Trending › Bestseller (max 2 on cards); low stock shown as an image strip |
| Motion | `motion/react`, ease `cubic-bezier(0.22,1,0.36,1)`; interactions 150–300ms, reveals 0.6–1s, page enter 0.45s; `MotionConfig reducedMotion="user"` + CSS reduced-motion overrides |
| Overlays | `useLockScroll`, `useEscape`, `useFocusTrap` (`src/hooks/use-overlay.ts`) for every drawer/sheet/lightbox |
| Breakpoints | Tailwind defaults + `min-[360px]`, `min-[375px]`, `min-[400px]` for small phones; desktop nav from `xl` (1280px) |

## Images

* `next.config.ts` serves AVIF/WebP, widths capped at the source size (1200px products, 1920px banners).
* Blur placeholders: `node scripts/generate-placeholders.mjs` after adding images (writes `src/data/image-placeholders.ts`).
* Product gallery keeps slides mounted, loads only the active image and its neighbours, and swipes natively.
* Phone/desktop art direction for banners: `ArtDirectedImage` (`<picture>`, one download per device).

## Replacing images

* Product photos: drop 3:4 images (≥1200×1600) into `public/assets/products/<slug>/` and
  update `images` in `src/data/products.ts`.
* Logo: the original is `public/assets/logo/vetrillai-logo-1200.webp`; the header uses the
  transparent wordmark extracted from it. Supply an SVG/PNG master to replace these.

## Deploying to Vercel

1. Import the GitHub repo in Vercel (framework auto-detected as Next.js).
2. Set `NEXT_PUBLIC_SITE_URL` to the production domain.
3. Deploy. No other environment variables are required for this frontend phase.

## Backend integration (next phase)

* **Supabase** — replace function bodies in `src/services/*.ts` with Supabase queries;
  auth in `src/services/auth.ts` maps 1:1 to `supabase.auth.*`; protect `/account` and
  `/admin` with a `proxy.ts` session check + admin role; move product images to Storage.
* **Razorpay** — implement `POST /api/payments/razorpay/order` and `/verify` route handlers
  (server-only secrets), open Razorpay Checkout from `CheckoutView`, and add a webhook to
  update order payment status. See comments in `src/services/commerce.ts`.
* **Coupons** — move validation server-side (currently `validateCoupon` mock).

## Placeholder content to replace before launch

* Prices (Instagram posts say “comment PRICE”), stock levels and ratings.
* Authentication: `src/services/auth.ts` returns "not configured" until Supabase is connected — sign-in never fakes success. The account area can be opened as a clearly labelled sample-data preview.
* Products flagged `isPlaceholder` in `src/data/products.ts` (built from alternate shots).
* Testimonials, sample reviews, admin/order/customer mock data.
* Contact phone/WhatsApp/email in `src/constants/site.ts`.
* Policy pages are templates — have them reviewed.

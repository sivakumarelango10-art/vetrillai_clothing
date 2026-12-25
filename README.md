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
npm run typecheck
npm test           # Vitest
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
    admin/       login + (panel): dashboard, store, website, marketing, content, settings
    api/         cms/media (uploads), media (serves uploads), preview (Draft Mode)
  cms/           schema (Zod), seed, validation, auth, repository (files | Supabase), actions, theme
  components/    ui (shadcn) · layout · motion · home · product · shop · cart · checkout ·
                 account · admin · forms · shared
  constants/     site config, navigation, announcements
  data/          mock catalogue, content, admin data, policies
  hooks/         use-media-query, use-overlay (scroll lock, escape, focus trap)
  lib/           utils, formatting, pricing
  services/      products, commerce, auth — the ONLY layer that touches data
  stores/        zustand: cart, wishlist/recently-viewed, ui/session
  types/         domain types (mirror future Supabase tables)
```

## CMS and admin panel (`/admin`)

1. Copy the admin variables from `.env.example` into `.env.local`: `ADMIN_EMAIL`, `ADMIN_PASSWORD`,
   `ADMIN_SESSION_SECRET` (32+ random characters). Optional: `EDITOR_EMAIL` / `EDITOR_PASSWORD` for a
   person who may edit drafts but not publish.
2. Sign in at `/admin/login`.
3. Edit anything. Changes stay in one draft until you press **Save draft** and then **Publish**.
   Visitors only ever receive the published version. Every publish is kept under **Version history**.

| Storage | When | Notes |
| --- | --- | --- |
| Files | default | `content/*.json` and `public/uploads/`. For local work or a server with a permanent disk. Commit both folders to ship the content with a deploy. |
| Read-only files | on Vercel without Supabase | The committed content is shown; saving is refused with a message. |
| Supabase | `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` set | Run `supabase/migrations/0001_cms.sql` first. The key stays on the server. |

Vercel limits a request body to about 4.5 MB, so larger uploads need direct-to-storage uploads there.

Not connected yet: real orders and customers, online payments, reviews, newsletter and contact form delivery.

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
3. To edit content on the live site, also set the admin and Supabase variables (see CMS and admin panel).
4. Deploy.

## Backend integration (next phase)

* **Supabase** — replace function bodies in `src/services/*.ts` with Supabase queries;
  customer auth in `src/services/auth.ts` maps 1:1 to `supabase.auth.*`; protect `/account`.
  The admin panel and CMS storage are already done (see CMS and admin panel).
* **Razorpay** — implement `POST /api/payments/razorpay/order` and `/verify` route handlers
  (server-only secrets), open Razorpay Checkout from `CheckoutView`, and add a webhook to
  update order payment status. See comments in `src/services/commerce.ts`.
* **Coupons** — codes are checked on the server; check them again when real orders are created.

## Placeholder content to replace before launch

* Prices (Instagram posts say “comment PRICE”), stock levels and ratings.
* Authentication: `src/services/auth.ts` returns "not configured" until Supabase is connected — sign-in never fakes success. The account area can be opened as a clearly labelled sample-data preview.
* Products flagged `isPlaceholder` in `src/data/products.ts` (built from alternate shots).
* Testimonials, sample reviews, admin/order/customer mock data.
* Contact phone/WhatsApp/email in `src/constants/site.ts`.
* Policy pages are templates — have them reviewed.

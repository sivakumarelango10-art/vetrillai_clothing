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
    (auth)/      login, register, forgot-password (split-screen layout)
    admin/       dashboard, analytics, products (+new, [id]), categories, inventory,
                 orders, customers, coupons, settings
  components/    ui (shadcn) · layout · motion · home · product · shop · cart · checkout ·
                 account · admin · forms · shared
  constants/     site config, navigation, announcements
  data/          mock catalogue, content, admin data, policies
  hooks/         use-media-query
  lib/           utils, formatting, pricing
  services/      products, commerce, auth — the ONLY layer that touches data
  stores/        zustand: cart, wishlist/recently-viewed, ui/session, admin
  types/         domain types (mirror future Supabase tables)
```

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
* Products flagged `isPlaceholder` in `src/data/products.ts` (built from alternate shots).
* Testimonials, sample reviews, admin/order/customer mock data.
* Contact phone/WhatsApp/email in `src/constants/site.ts`.
* Policy pages are templates — have them reviewed.

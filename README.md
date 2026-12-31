# Vetrillai Clothing — Store & Admin

Fashion e-commerce platform for **Vetrillai Clothing** — *Wear Your Story*.
Built with Next.js 16 (App Router, Cache Components), React 19, TypeScript, Tailwind CSS v4,
shadcn/ui (Base UI), Motion, Zustand, React Hook Form + Zod, and Supabase (Postgres, Auth, Storage, Realtime).
Payments use Razorpay. Address forms fill in the district and state through India Post's public PIN code directory (`src/app/api/pincode`).

> Brand spelling follows the official logo and Instagram handle: **VETRILLAI** (`@vetrillai_clothing`).

## Run locally

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # production build
npm start          # serve the production build
npm run lint
npm run typecheck
npm test           # Vitest (database tests are skipped without TEST_DATABASE_URL)
npm run test:e2e   # Playwright, see Tests
npm run db:seed    # publish the original site content into an empty database
```

Copy `.env.example` to `.env` first. Every name is explained there. If a name is also in `.env.local`, that file wins.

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
    (store)/     storefront, checkout and account/*
    (auth)/      login (customers and administrators), register, forgot-password, reset-password
    admin/       (panel): dashboard, orders, products (with categories and collections), customers, inventory, reviews, website, settings
    api/         admin/<name> (what the admin screens read), cms/media (uploads), media, preview (Draft Mode), webhooks/razorpay
    auth/callback   Google sign-in and email links
  cms/           schema (Zod), validation, repository (files | Supabase), editor actions, theme
  components/    ui (shadcn) · layout · home · product · shop · cart · checkout · account · admin · shared
  data/          original site content, used once by `db:seed` (and as a fallback without a database)
  hooks/         use-realtime, use-bag, use-overlay …
  lib/           shared schemas, formatting, safe redirects
  proxy.ts       refreshes sessions, sends signed-out visitors to /login
  server/        server-only: session and roles, orders, payments, rate limits, email, actions/*
  stores/        zustand: cart, wishlist, ui
supabase/migrations/   0001 CMS storage, 0002 commerce, 0003 error log, 0004 order search indexes, 0005 developer role, 0006 own sizes, 0007 live updates, 0008 order tracking, 0009 Instagram followers
tests/           unit tests, db/ (Postgres), e2e/ (Playwright)
```

## Accounts and roles

Everyone signs in at `/login`. There are three roles, `user`, `admin` and `developer`, stored in `profiles.role`. Nobody can
change their own role: the website and the browser API both lack permission to do it.

**First administrator.** Set `ADMIN_BOOTSTRAP_EMAIL`, then register or use Google with that email. Once the
address is verified and no administrator exists, that account becomes the administrator. This happens once and
is written to `audit_logs`. After that the variable has no effect and can be removed.

**Changing the administrator.** The new person signs in once. Then, in the Supabase SQL editor:

```sql
select private.set_user_role('new-admin@example.com', 'admin');
select private.set_user_role('old-admin@example.com', 'user');
```

The function refuses unverified emails and refuses to remove the last administrator.

**Developer.** Can do everything an administrator can, and also hides and shows sections of the admin panel at
`/admin/developer`. Make somebody a developer the same way:

```sql
select private.set_user_role('developer@example.com', 'developer');
```

A hidden section leaves the administrators' menu, its address shows a notice, the server refuses its actions, and a save by an
administrator leaves its settings as they were (`src/cms/hidden.ts`). Open panels follow at once. Dashboard, Analytics,
Products and Customers can't be hidden. The names are in `src/lib/admin-sections.ts`, the choices in `admin_sections`,
and every change is in `audit_logs`. Website management starts hidden. There is one shared draft, so when an
administrator publishes, a developer's saved changes to hidden sections go live too.

## Errors

Every status and its wording is defined once, in `src/lib/errors.ts`. API routes answer with
`{ success: false, error: { code, message, status, requestId } }` (`src/server/http.ts`), server actions with
`{ ok: false, error, code, reference }` (`src/server/failure.ts`), and client code calls actions through `call()`
(`src/lib/call.ts`), which also turns a lost connection or a timeout into a message. Unexpected errors go to the server
output and to `error_log`, cleaned of personal data and secrets, one row per problem per day, kept for 30 days.
Administrators see them at `/admin/settings/errors`. Without migration 0003 they appear in the server output only.

## Admin data

Everything the admin screens read comes from `POST /api/admin/<name>`; the list is `src/server/admin-reads.ts`, and
screens use it with `useRead()` (`src/components/admin/store/read.ts`). Reads are no server actions, because the browser
runs those one after another. Changes stay server actions. Both go through `adminGate()` (`src/server/admin-gate.ts`),
which checks session, role, hidden section and rate limit. A screen shows its last data at once and refreshes it in the
background; leaving the admin panel clears it.

Server actions keep their names between deployments, so a page that is still open keeps working: `next.config.ts` derives
Next.js' key for them from `SUPABASE_SECRET_KEY`. Set `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY` to use a key of your own.

## Website editor

Changes stay in one draft until **Save draft** and then **Publish**. Visitors only get the published version.
Every publish is kept under **Version history**. Prices, stock, coupons and orders are always checked in the
database at checkout, never taken from the browser. Vercel limits a request to about 4.5 MB, so keep uploads
below that.

**Stock is kept per size** (and colour) under Inventory and in the product editor. A changed number applies at once
and is never below 0; adding or removing a size, or splitting one shared number into sizes, takes effect with **Publish**.
Nobody can choose or order more pieces of a size than there are, or more than 10. **History** on a product lists every
change with its reason, order and person. A product whose sizes are all sold leaves the shop, search, collections and
sitemap by itself and returns with the first restocked size; its own address then says it is out of stock.

## Orders and payments

Checkout has three steps: details, delivery and payment, review. Only the last button ("Confirm order") creates an order.
A guest signs in or registers first and comes back to the same step (`next` in the address); the bag stays in the browser.
After any other sign-in customers land on the homepage and administrators in the admin panel (`src/lib/safe-path.ts`).

1. `create_order` prices the bag, checks the coupon, takes the stock and stores the order in one transaction.
2. Cash on delivery stops there. For Razorpay the server creates a Razorpay order (minimum 100 paise) and the browser opens checkout.
3. The order becomes paid only after the server checks the signature, or when the signed webhook arrives.
   Repeated or late messages don't change anything twice.
4. An online order that isn't paid within 30 minutes is cancelled and its stock goes back.

An order goes from Order placed to Confirmed, Processing, Dispatched and Delivered, one step at a time and never back.
It can be cancelled until it is dispatched, with a reason the customer sees; its stock goes back once. The database
enforces this (`set_order_status`). The payment has its own status: delivering a cash order doesn't mark it paid, an
administrator records the cash. A refund counts as completed only when Razorpay confirms it. Every step, payment and
refund appears in the customer's order and under Notifications, and by email when `RESEND_API_KEY` is set. There are no
text messages.

A second payment for the same order, or one of a different amount, is shown in the order; refund it in Razorpay's dashboard.

## Instagram followers

The footer, phone menu, Instagram gallery and the "community" statistics show the follower count of the account in
Settings › Store information. It starts at 16.4K and comes from Instagram after the first successful sync. The server reads it
through Meta's official Instagram API with Instagram Login: every 6 hours (`schedules` in `vercel.json`, which calls
`/api/cron/instagram`), or with **Sync now** on the same settings screen. Visitors never cause a request to Instagram, and
the last good number stays when a sync fails. A statistic uses it when "Show the Instagram follower count instead" is on.

To connect the account:

1. In the Instagram app, make the account a **Business** or **Creator** account. Personal accounts have no API access.
2. On developers.facebook.com create an app of the type **Business** and add the product Instagram. The app's standard access
   is enough for your own account; no app review is needed.
3. Open Instagram › API setup with Instagram business login, choose **Generate token** next to the account, sign in and
   allow `instagram_business_basic`.
4. In Vercel, set `INSTAGRAM_ACCESS_TOKEN` to that token and `CRON_SECRET` to at least 16 random characters, both for
   Production and marked as sensitive. Redeploy, then press **Sync now**.

The token is valid for 60 days and renewed by the server long before that. The renewed one is kept encrypted in
`instagram_sync`, a table no browser can read. If the access is ever lost (a changed password, for example), the settings
screen says so: create a new token and replace the variable.

## Tests

`tests/db` and `tests/e2e` write test data, so they refuse to run against anything but a local Supabase. The browser
tests also refuse a build that was made with other settings.

```bash
npx supabase start          # needs Docker; prints the local URL and keys
npx tsx scripts/seed.ts --env .env.e2e
npx next build              # with the .env.e2e values in the environment
npm run test:e2e
TEST_DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:57322/postgres npm test
```

Put the local URL and keys in `.env.e2e` under the names from `.env.example`, plus
`NEXT_PUBLIC_SITE_URL=http://localhost:3006`, `ADMIN_BOOTSTRAP_EMAIL=owner@example.com` and
`RAZORPAY_WEBHOOK_SECRET=local-hook`. Also add a blank `SUPABASE_URL=`, so a value in `.env.local` can't point the
tests at the real database. The CLI can't read an `.env.local` that starts with a byte order mark;
save it as plain UTF-8.

## Design system

Tokens live in `src/app/globals.css` (`@theme`), shared components in `src/components/shared`.

| Area | Standard |
| --- | --- |
| Colours | Ivory `#f7f3ec` (page), Paper `#fbf9f5` (cards), Sand `#ede6da`, Beige `#c8b595`, Ink `#161513` (text/primary), Olive `#3b4426` (brand accent from the logo), Clay `#945735` (sale/alerts), Taupe `#6e675d` (secondary text) |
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

* Photos are shown from ready-made sizes (widths in `src/lib/image-sizes.json`), so no visitor waits for one to be made. Uploads get theirs on the server (`src/cms/images.ts`), stripped of location data. Browsers keep them.
* After adding files to `public/assets`: `node scripts/generate-placeholders.mjs` (writes the sizes to `public/sized`, blur placeholders and the file list).
* An uploaded photo that is taken out is deleted from storage and the database: at once if it was never saved, otherwise when the change is published. Photos shown in an order are kept.
* Product gallery keeps slides mounted, loads only the active image and its neighbours, and swipes natively.
* Phone/desktop art direction for banners: `ArtDirectedImage` (`<picture>`, one download per device).

## Replacing images

* Product photos: upload them on the product in the admin panel (3:4, ≥1200×1600), or drop them into
  `public/assets/products/<slug>/` and run `node scripts/generate-placeholders.mjs`.
* Give a changed file a new name: browsers keep a photo for a month under its old one.
* Logo: the original is `public/assets/logo/vetrillai-logo-1200.webp`; the header uses the
  transparent wordmark extracted from it. Supply an SVG/PNG master to replace these.

## Deploying

Database first, website second: with `SUPABASE_SECRET_KEY` set but the tables missing, the store shows its built-in content and nobody can order. All migrations can be run again safely and don't delete data.

1. Back up: Supabase → Database → Backups.
2. Run `supabase/migrations/0001_cms.sql`, `0002_commerce.sql`, `0003_error_log.sql`, `0004_order_indexes.sql`, `0005_developer_role.sql`, `0006_own_sizes.sql`, `0007_live_updates.sql`, `0008_order_tracking.sql` and `0009_instagram.sql` in order, in the Supabase SQL editor
   (or `psql "<DIRECT_URL>" -f supabase/migrations/0002_commerce.sql`).
3. `npm run db:seed` publishes the original content if the database has none.
4. Vercel → Settings → Environment Variables: set the names from `.env.example` for Production. For Preview use
   a separate Supabase project and Razorpay **test** keys. `DATABASE_URL` and `DIRECT_URL` aren't needed there.
5. Deploy, then check: sign in as the administrator, publish a small change, place a cash order.

`vercel.json` runs the server code in Dublin (`dub1`), next to the database in `eu-west-1`. If the database moves, change both.

To undo a release, use Vercel → Deployments → Promote on the previous one. The new tables don't disturb it.

### Settings outside the code

| Where | What |
| --- | --- |
| Supabase → Auth → URL Configuration | Site URL = your domain. Redirect URLs: `https://your-domain/auth/callback**` and `http://localhost:3000/auth/callback**` |
| Supabase → Auth → Providers | Email with **Confirm email** on. Google with the client ID and secret from Google Cloud; its redirect URI there is `https://<project-ref>.supabase.co/auth/v1/callback` |
| Supabase → Auth → SMTP | Your own mail server. The built-in one is only for testing and sends a few emails an hour |
| Supabase → Auth → Rate Limits | Review the limits after adding SMTP. Turn on IP address forwarding so limits count visitors and not the web server |
| Supabase → Auth → Passwords | Minimum 8 characters, leaked password protection if your plan has it |
| Supabase → Realtime | Check your plan's limit on open connections: each open store page uses one |
| Razorpay → Webhooks | `https://your-domain/api/webhooks/razorpay`, your `RAZORPAY_WEBHOOK_SECRET`, events `payment.authorized`, `payment.captured`, `payment.failed`, `order.paid`, `refund.created`, `refund.processed`, `refund.failed` |
| Resend → Domains | Verify the domain used in `EMAIL_FROM` |

## Before launch

* Check every price, stock number and product description: they started as placeholders.
* Replace the sample testimonials in the admin panel.
* Check the store's phone, WhatsApp, email and delivery text in the admin panel. Every contact link opens that WhatsApp
  address, except Contact in the menu, which opens the contact page; while it is empty, the one in `src/constants/site.ts`. The floating Instagram button uses the store's Instagram address.
* Have the policy pages reviewed.

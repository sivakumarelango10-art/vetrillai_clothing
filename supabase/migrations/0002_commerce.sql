-- Vetrillai commerce schema: accounts, catalogue, stock, orders, payments, coupons, audit, rate limits.
-- Additive: nothing from 0001_cms.sql is dropped. Safe to run again.
--
-- Access model
--   * Browser roles (anon, authenticated) get SELECT on what RLS allows, plus a few column-limited writes
--     on the customer's own rows. They can never write roles, prices, stock, orders or payments.
--   * Every other write goes through the Next.js server with the secret key (service_role), after the
--     server has checked the signed-in user. Functions below are executable by service_role only.

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
grant usage on schema private to authenticated, service_role;

/* ------------------------------------------------------------------ */
/* Accounts                                                            */
/* ------------------------------------------------------------------ */

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null default '',
  full_name text not null default '' check (char_length(full_name) <= 120),
  phone text not null default '' check (phone ~ '^$|^[6-9][0-9]{9}$'),
  avatar_url text not null default '' check (avatar_url ~ '^$|^https://' and char_length(avatar_url) <= 2048),
  role text not null default 'user' check (role in ('admin', 'user')),
  account_status text not null default 'active' check (account_status in ('active', 'suspended')),
  last_sign_in_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists profiles_created_at_idx on public.profiles (created_at desc);
create index if not exists profiles_admin_idx on public.profiles (id) where role = 'admin';

create table if not exists public.user_addresses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  label text not null default 'Home' check (char_length(label) between 1 and 40),
  full_name text not null check (char_length(full_name) between 2 and 120),
  phone text not null check (phone ~ '^[6-9][0-9]{9}$'),
  line1 text not null check (char_length(line1) between 5 and 200),
  line2 text not null default '' check (char_length(line2) <= 200),
  city text not null check (char_length(city) between 2 and 80),
  state text not null check (char_length(state) between 2 and 80),
  pincode text not null check (pincode ~ '^[1-9][0-9]{5}$'),
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists user_addresses_user_idx on public.user_addresses (user_id, created_at);
create unique index if not exists user_addresses_one_default on public.user_addresses (user_id) where is_default;

create table if not exists public.user_preferences (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  order_updates boolean not null default true,
  new_drops boolean not null default false,
  restock_alerts boolean not null default false,
  updated_at timestamptz not null default now()
);

/* ------------------------------------------------------------------ */
/* Audit log                                                           */
/* ------------------------------------------------------------------ */

create table if not exists public.audit_logs (
  id bigint generated always as identity primary key,
  actor_id uuid,
  actor text not null default 'system',
  action text not null,
  resource_type text not null default '',
  resource_id text not null default '',
  detail text not null default '',
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists audit_logs_created_at_idx on public.audit_logs (created_at desc);
create index if not exists audit_logs_resource_idx on public.audit_logs (resource_type, resource_id, created_at desc);

/* ------------------------------------------------------------------ */
/* Catalogue (written by cms_publish from the published document)      */
/* ------------------------------------------------------------------ */

create table if not exists public.product_categories (
  slug text primary key,
  name text not null,
  tagline text not null default '',
  image text not null default '',
  visible boolean not null default true,
  position integer not null default 0
);

create table if not exists public.products (
  id text primary key,
  slug text not null,
  name text not null,
  subtitle text not null default '',
  description text not null default '',
  category_slug text references public.product_categories(slug) on delete set null,
  fabric text not null default '',
  sku text not null default '',
  price numeric(12, 2) not null check (price > 0),
  sale_price numeric(12, 2) check (sale_price > 0),
  discount_percent integer generated always as (case when sale_price < price then round((price - sale_price) / price * 100)::integer else 0 end) stored,
  status text not null default 'draft' check (status in ('published', 'draft', 'archived')),
  publish_at timestamptz,
  is_featured boolean not null default false,
  labels text[] not null default '{}',
  tags text[] not null default '{}',
  highlights jsonb not null default '[]'::jsonb,
  care jsonb not null default '[]'::jsonb,
  specs jsonb not null default '{}'::jsonb,
  seo jsonb not null default '{}'::jsonb,
  position integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists products_slug_idx on public.products (slug) where status <> 'archived';
create index if not exists products_category_idx on public.products (category_slug);
create index if not exists products_status_idx on public.products (status, position);

create table if not exists public.product_images (
  product_id text not null references public.products(id) on delete cascade,
  position integer not null,
  src text not null,
  alt text not null default '',
  primary key (product_id, position)
);

create table if not exists public.product_colors (
  product_id text not null references public.products(id) on delete cascade,
  name text not null,
  hex text not null,
  position integer not null default 0,
  primary key (product_id, name)
);

create table if not exists public.product_sizes (
  code text primary key,
  position integer not null
);
insert into public.product_sizes (code, position) values ('XS', 1), ('S', 2), ('M', 3), ('L', 4), ('XL', 5), ('XXL', 6)
on conflict (code) do nothing;

create table if not exists public.product_badges (
  product_id text not null references public.products(id) on delete cascade,
  kind text not null check (kind in ('new', 'bestseller', 'trending', 'limited', 'exclusive', 'custom')),
  label text not null default '',
  background text not null default '',
  foreground text not null default '',
  primary key (product_id, kind)
);

-- Live stock. One row per variant, or one shared row when a product isn't tracked by variant.
-- Publishing never overwrites a quantity: it only creates missing rows.
create table if not exists public.product_inventory (
  id text primary key,
  product_id text not null references public.products(id) on delete cascade,
  quantity integer not null default 0 check (quantity >= 0),
  updated_at timestamptz not null default now()
);
create index if not exists product_inventory_product_idx on public.product_inventory (product_id);

create table if not exists public.product_variants (
  id text primary key,
  product_id text not null references public.products(id) on delete cascade,
  inventory_id text not null references public.product_inventory(id),
  size text not null references public.product_sizes(code),
  color text not null,
  sku text not null default '',
  active boolean not null default true
);
create unique index if not exists product_variants_option_idx on public.product_variants (product_id, size, color) where active;
create index if not exists product_variants_inventory_idx on public.product_variants (inventory_id);
create index if not exists product_variants_size_idx on public.product_variants (size);

create table if not exists public.collections (
  slug text primary key,
  name text not null,
  description text not null default '',
  image text not null default '',
  banner text not null default '',
  portrait text not null default '',
  visible boolean not null default true,
  layout text not null default 'auto',
  seo jsonb not null default '{}'::jsonb,
  position integer not null default 0
);

create table if not exists public.collection_products (
  collection_slug text not null references public.collections(slug) on delete cascade,
  product_id text not null references public.products(id) on delete cascade,
  position integer not null default 0,
  primary key (collection_slug, product_id)
);
create index if not exists collection_products_product_idx on public.collection_products (product_id);

create table if not exists public.product_reviews (
  id uuid primary key default gen_random_uuid(),
  product_id text not null references public.products(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  author_name text not null check (char_length(author_name) between 2 and 60),
  rating smallint not null check (rating between 1 and 5),
  title text not null check (char_length(title) between 2 and 100),
  body text not null check (char_length(body) between 10 and 2000),
  size text not null default '',
  verified boolean not null default false,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now(),
  unique (user_id, product_id)
);
create index if not exists product_reviews_product_idx on public.product_reviews (product_id, created_at desc) where status = 'approved';
create index if not exists product_reviews_status_idx on public.product_reviews (status, created_at desc);

create table if not exists public.wishlist_items (
  user_id uuid not null references public.profiles(id) on delete cascade,
  product_id text not null references public.products(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, product_id)
);
create index if not exists wishlist_items_product_idx on public.wishlist_items (product_id);

create table if not exists public.restock_requests (
  user_id uuid not null references public.profiles(id) on delete cascade,
  product_id text not null references public.products(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, product_id)
);
create index if not exists restock_requests_product_idx on public.restock_requests (product_id);

/* ------------------------------------------------------------------ */
/* Coupons, orders and payments                                        */
/* ------------------------------------------------------------------ */

create table if not exists public.coupons (
  code text primary key check (code ~ '^[A-Z0-9]{3,24}$'),
  description text not null default '',
  type text not null check (type in ('percent', 'flat', 'shipping')),
  value numeric(12, 2) not null default 0 check (value >= 0),
  min_subtotal numeric(12, 2) not null default 0 check (min_subtotal >= 0),
  max_discount numeric(12, 2) check (max_discount > 0),
  usage_limit integer check (usage_limit > 0),
  per_user_limit integer check (per_user_limit > 0),
  first_order_only boolean not null default false,
  expires_at timestamptz,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (type <> 'percent' or value between 0 and 100)
);

create sequence if not exists public.order_number_seq start 10001;

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  number text not null unique default ('VT' || nextval('public.order_number_seq')),
  -- Kept when an account is deleted, so the sales record survives.
  user_id uuid references public.profiles(id) on delete set null,
  idempotency_key uuid not null,
  customer_name text not null,
  email text not null,
  phone text not null,
  shipping_address jsonb not null,
  delivery text not null default 'standard' check (delivery in ('standard', 'priority')),
  status text not null default 'pending' check (status in ('pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled', 'returned')),
  payment_method text not null check (payment_method in ('razorpay', 'cod')),
  payment_status text not null default 'pending' check (payment_status in ('pending', 'paid', 'failed', 'refund_due', 'refunded', 'void')),
  currency text not null default 'INR',
  subtotal numeric(12, 2) not null check (subtotal >= 0),
  discount numeric(12, 2) not null default 0 check (discount >= 0),
  shipping numeric(12, 2) not null default 0 check (shipping >= 0),
  fees numeric(12, 2) not null default 0 check (fees >= 0),
  total numeric(12, 2) not null check (total >= 0),
  coupon_code text,
  cancel_reason text not null default '',
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (total = subtotal - discount + shipping + fees),
  unique (user_id, idempotency_key)
);
create index if not exists orders_user_idx on public.orders (user_id, created_at desc);
create index if not exists orders_created_idx on public.orders (created_at desc);
create index if not exists orders_status_idx on public.orders (status, created_at desc);
create index if not exists orders_expiring_idx on public.orders (expires_at) where status = 'pending' and expires_at is not null;

-- Snapshot of what was bought: later catalogue changes never touch these rows.
create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id text not null,
  variant_id text not null,
  inventory_id text not null,
  name text not null,
  slug text not null,
  sku text not null default '',
  image text not null default '',
  size text not null,
  color text not null,
  unit_price numeric(12, 2) not null check (unit_price >= 0),
  quantity integer not null check (quantity > 0),
  line_total numeric(12, 2) generated always as (unit_price * quantity) stored
);
create index if not exists order_items_order_idx on public.order_items (order_id);
create index if not exists order_items_product_idx on public.order_items (product_id);

create table if not exists public.order_status_history (
  id bigint generated always as identity primary key,
  order_id uuid not null references public.orders(id) on delete cascade,
  status text not null,
  note text not null default '',
  actor_id uuid,
  created_at timestamptz not null default now()
);
create index if not exists order_status_history_order_idx on public.order_status_history (order_id, id);

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references public.orders(id) on delete cascade,
  provider text not null check (provider in ('razorpay', 'cod')),
  provider_order_id text unique,
  provider_payment_id text unique,
  amount numeric(12, 2) not null check (amount >= 0),
  refunded_amount numeric(12, 2) not null default 0 check (refunded_amount >= 0),
  currency text not null default 'INR',
  status text not null default 'created' check (status in ('created', 'failed', 'captured', 'refunded')),
  verified boolean not null default false,
  method text not null default '',
  failure_reason text not null default '',
  created_at timestamptz not null default now(),
  captured_at timestamptz,
  updated_at timestamptz not null default now()
);

create table if not exists public.payment_events (
  id bigint generated always as identity primary key,
  provider text not null default 'razorpay',
  event_id text not null,
  event_type text not null,
  provider_order_id text not null default '',
  provider_payment_id text not null default '',
  amount numeric(12, 2),
  outcome text not null default '',
  received_at timestamptz not null default now(),
  unique (provider, event_id)
);
create index if not exists payment_events_order_idx on public.payment_events (provider_order_id);

create table if not exists public.coupon_redemptions (
  order_id uuid primary key references public.orders(id) on delete cascade,
  coupon_code text not null references public.coupons(code),
  user_id uuid references public.profiles(id) on delete set null,
  amount numeric(12, 2) not null default 0,
  status text not null default 'reserved' check (status in ('reserved', 'redeemed', 'released')),
  created_at timestamptz not null default now()
);
create index if not exists coupon_redemptions_live_idx on public.coupon_redemptions (coupon_code, user_id) where status <> 'released';
create index if not exists coupon_redemptions_user_idx on public.coupon_redemptions (user_id);

/* ------------------------------------------------------------------ */
/* Published website configuration (written by cms_publish)            */
/* ------------------------------------------------------------------ */

create table if not exists public.site_settings (key text primary key, value jsonb not null, updated_at timestamptz not null default now());
create table if not exists public.theme_settings (id smallint primary key default 1 check (id = 1), value jsonb not null, updated_at timestamptz not null default now());
create table if not exists public.footer_config (id smallint primary key default 1 check (id = 1), value jsonb not null, updated_at timestamptz not null default now());

create table if not exists public.pages (
  id text primary key,
  slug text not null unique,
  kind text not null,
  title text not null,
  visible boolean not null default true,
  seo jsonb not null default '{}'::jsonb,
  position integer not null default 0
);
create table if not exists public.page_sections (
  id text primary key,
  page_id text not null references public.pages(id) on delete cascade,
  type text not null,
  name text not null default '',
  visible boolean not null default true,
  position integer not null,
  starts_at timestamptz,
  ends_at timestamptz,
  settings jsonb not null default '{}'::jsonb,
  style jsonb not null default '{}'::jsonb
);
create index if not exists page_sections_page_idx on public.page_sections (page_id, position);

create table if not exists public.navigation_menus (id text primary key, name text not null);
create table if not exists public.navigation_items (
  menu_id text not null references public.navigation_menus(id) on delete cascade,
  id text not null,
  parent_id text,
  label text not null,
  href text not null default '',
  type text not null default 'link',
  visible boolean not null default true,
  position integer not null,
  primary key (menu_id, id),
  foreign key (menu_id, parent_id) references public.navigation_items(menu_id, id) on delete cascade
);
create index if not exists navigation_items_parent_idx on public.navigation_items (menu_id, parent_id);

create table if not exists public.campaigns (
  id text primary key,
  name text not null,
  kind text not null,
  enabled boolean not null default true,
  starts_at timestamptz,
  ends_at timestamptz,
  coupon_code text not null default '',
  landing_page text not null default '',
  collection_slug text not null default '',
  section_id text not null default '',
  announcement_text text not null default '',
  notes text not null default ''
);
create index if not exists campaigns_coupon_idx on public.campaigns (coupon_code) where coupon_code <> '';

create table if not exists public.announcement_messages (
  id text primary key,
  message text not null,
  href text not null default '',
  starts_at timestamptz,
  ends_at timestamptz,
  position integer not null default 0
);

/* ------------------------------------------------------------------ */
/* Inbox, notifications and rate limits                                */
/* ------------------------------------------------------------------ */

create table if not exists public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete set null,
  name text not null check (char_length(name) between 2 and 120),
  email text not null check (char_length(email) <= 254),
  phone text not null default '',
  topic text not null default '',
  order_number text not null default '',
  message text not null check (char_length(message) between 1 and 4000),
  status text not null default 'new' check (status in ('new', 'handled')),
  created_at timestamptz not null default now()
);
create index if not exists contact_messages_status_idx on public.contact_messages (status, created_at desc);
create index if not exists contact_messages_user_idx on public.contact_messages (user_id);

create table if not exists public.newsletter_subscribers (
  email text primary key check (email = lower(email) and char_length(email) <= 254),
  created_at timestamptz not null default now()
);

-- One row per order email, so a retry can never send the same message twice.
create table if not exists public.notifications (
  order_id uuid not null references public.orders(id) on delete cascade,
  kind text not null,
  status text not null check (status in ('sending', 'sent', 'failed', 'not_configured')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (order_id, kind)
);

create unlogged table if not exists private.rate_limits (
  key text not null,
  window_seconds integer not null,
  window_start timestamptz not null,
  hits integer not null,
  primary key (key, window_seconds)
);

/* ------------------------------------------------------------------ */
/* Role checks                                                         */
/* ------------------------------------------------------------------ */

-- SECURITY DEFINER so policies on profiles don't recurse. They only ever answer about the caller.
create or replace function private.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = (select auth.uid()) and role = 'admin' and account_status = 'active');
$$;

create or replace function private.is_active() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = (select auth.uid()) and account_status = 'active');
$$;

-- The CMS policies from 0001 call this name. It now follows the profile role; admin_users is no longer used.
create or replace function public.is_cms_admin() returns boolean
language sql stable security invoker set search_path = '' as $$
  select private.is_admin();
$$;
comment on table public.admin_users is 'Superseded by public.profiles.role. Not read by the application.';

/* ------------------------------------------------------------------ */
/* Realtime notifications (ids only, never personal or payment data)   */
/* ------------------------------------------------------------------ */

create or replace function private.emit(p_topic text, p_event text, p_payload jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform realtime.send(p_payload, p_event, p_topic, true);
exception when others then
  -- A missed live update must never undo an order or a payment.
  raise warning 'realtime broadcast failed: %', sqlerrm;
end $$;

create or replace function private.on_order_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.status = old.status and new.payment_status = old.payment_status then return null; end if;
  perform private.emit('admin', 'order', jsonb_build_object('id', new.id, 'number', new.number, 'status', new.status, 'created', tg_op = 'INSERT'));
  if new.user_id is not null then
    perform private.emit('user:' || new.user_id, 'order', jsonb_build_object('id', new.id, 'number', new.number, 'status', new.status));
  end if;
  return null;
end $$;
create or replace trigger orders_notify after insert or update of status, payment_status on public.orders
  for each row execute function private.on_order_change();

create or replace function private.on_inventory_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.emit('store', 'inventory', jsonb_build_object('productId', new.product_id));
  perform private.emit('admin', 'inventory', jsonb_build_object('productId', new.product_id));
  return null;
end $$;
create or replace trigger inventory_notify after update of quantity on public.product_inventory
  for each row when (old.quantity is distinct from new.quantity) execute function private.on_inventory_change();

create or replace function private.on_profile_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    perform private.emit('admin', 'customer', '{}'::jsonb);
  else
    perform private.emit('user:' || new.id, 'account', '{}'::jsonb);
  end if;
  return null;
end $$;
create or replace trigger profiles_notify_insert after insert on public.profiles
  for each row execute function private.on_profile_change();
create or replace trigger profiles_notify_update after update of role, account_status on public.profiles
  for each row when (old.role is distinct from new.role or old.account_status is distinct from new.account_status) execute function private.on_profile_change();

create or replace function private.on_inbox_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.emit('admin', 'inbox', '{}'::jsonb);
  return null;
end $$;
create or replace trigger contact_notify after insert on public.contact_messages for each row execute function private.on_inbox_change();
create or replace trigger reviews_notify after insert on public.product_reviews for each row execute function private.on_inbox_change();

/* ------------------------------------------------------------------ */
/* Table triggers                                                      */
/* ------------------------------------------------------------------ */

create or replace function private.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;
create or replace trigger profiles_touch before update on public.profiles for each row execute function private.touch_updated_at();
create or replace trigger user_addresses_touch before update on public.user_addresses for each row execute function private.touch_updated_at();
create or replace trigger user_preferences_touch before update on public.user_preferences for each row execute function private.touch_updated_at();
create or replace trigger product_inventory_touch before update on public.product_inventory for each row execute function private.touch_updated_at();
create or replace trigger orders_touch before update on public.orders for each row execute function private.touch_updated_at();
create or replace trigger payments_touch before update on public.payments for each row execute function private.touch_updated_at();

-- Every Supabase Auth user gets a profile. The role is always 'user': sign-up metadata is never trusted for it.
create or replace function private.on_auth_user_created() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_phone text := coalesce(meta ->> 'phone', '');
  v_avatar text := coalesce(meta ->> 'avatar_url', '');
begin
  insert into public.profiles (id, email, full_name, phone, avatar_url, last_sign_in_at)
  values (
    new.id,
    lower(coalesce(new.email, '')),
    left(trim(coalesce(meta ->> 'full_name', meta ->> 'name', '')), 120),
    case when v_phone ~ '^[6-9][0-9]{9}$' then v_phone else '' end,
    case when v_avatar ~ '^https://' and char_length(v_avatar) <= 2048 then v_avatar else '' end,
    new.last_sign_in_at
  )
  on conflict (id) do nothing;
  return new;
end $$;
create or replace trigger on_auth_user_created after insert on auth.users
  for each row execute function private.on_auth_user_created();

create or replace function private.on_auth_user_updated() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.profiles set email = lower(coalesce(new.email, '')), last_sign_in_at = new.last_sign_in_at where id = new.id;
  return new;
end $$;
create or replace trigger on_auth_user_updated after update of email, last_sign_in_at on auth.users
  for each row when (old.email is distinct from new.email or old.last_sign_in_at is distinct from new.last_sign_in_at)
  execute function private.on_auth_user_updated();

-- Accounts created before this migration.
insert into public.profiles (id, email, full_name, last_sign_in_at, created_at)
select u.id, lower(coalesce(u.email, '')), left(trim(coalesce(u.raw_user_meta_data ->> 'full_name', u.raw_user_meta_data ->> 'name', '')), 120), u.last_sign_in_at, u.created_at
from auth.users u on conflict (id) do nothing;

create or replace function private.keep_one_default_address() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.is_default then
    update public.user_addresses set is_default = false where user_id = new.user_id and id <> new.id and is_default;
  end if;
  return new;
end $$;
create or replace trigger user_addresses_default before insert or update of is_default on public.user_addresses
  for each row execute function private.keep_one_default_address();

-- "Verified buyer" and moderation status are decided here, not by the reviewer.
create or replace function private.on_review_insert() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.status := 'pending';
  new.verified := exists (
    select 1 from public.orders o join public.order_items i on i.order_id = o.id
    where o.user_id = new.user_id and o.status = 'delivered' and i.product_id = new.product_id
  );
  return new;
end $$;
create or replace trigger product_reviews_verify before insert on public.product_reviews
  for each row execute function private.on_review_insert();

/* ------------------------------------------------------------------ */
/* Administrators                                                      */
/* ------------------------------------------------------------------ */

-- Called by the server after sign-in when the verified email matches ADMIN_BOOTSTRAP_EMAIL.
-- Works once: as soon as any administrator exists it does nothing.
create or replace function public.bootstrap_admin(p_user uuid, p_email text) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtextextended('vetrillai.bootstrap_admin', 0));
  if coalesce(p_email, '') = '' or exists (select 1 from public.profiles where role = 'admin') then return false; end if;
  if not exists (select 1 from auth.users where id = p_user and lower(email) = lower(trim(p_email)) and email_confirmed_at is not null) then return false; end if;
  update public.profiles set role = 'admin' where id = p_user and account_status = 'active';
  if not found then return false; end if;
  insert into public.audit_logs (actor_id, actor, action, resource_type, resource_id, detail)
  values (p_user, 'system', 'admin.bootstrap', 'profile', p_user::text, 'First administrator assigned');
  return true;
end $$;

-- Changing administrators later: run from the Supabase SQL editor only (no API role can execute it).
--   select private.set_user_role('new-admin@example.com', 'admin');
--   select private.set_user_role('old-admin@example.com', 'user');
create or replace function private.set_user_role(p_email text, p_role text) returns void
language plpgsql set search_path = '' as $$
declare v_id uuid;
begin
  if p_role not in ('admin', 'user') then raise exception 'Role must be admin or user'; end if;
  perform pg_advisory_xact_lock(hashtextextended('vetrillai.bootstrap_admin', 0));
  select id into v_id from auth.users where lower(email) = lower(trim(p_email)) and email_confirmed_at is not null;
  if v_id is null then raise exception 'No verified account uses that email. Ask them to sign in once first.'; end if;
  if p_role = 'user' and not exists (select 1 from public.profiles where role = 'admin' and account_status = 'active' and id <> v_id) then
    raise exception 'This is the only administrator. Promote the new one first.';
  end if;
  update public.profiles set role = p_role where id = v_id;
  insert into public.audit_logs (actor, action, resource_type, resource_id, detail) values ('sql editor', 'admin.role', 'profile', v_id::text, p_role);
end $$;

create or replace function public.set_account_status(p_user uuid, p_status text, p_actor uuid, p_actor_label text) returns void
language plpgsql set search_path = '' as $$
begin
  if p_status not in ('active', 'suspended') then raise exception 'unknown account status'; end if;
  update public.profiles set account_status = p_status where id = p_user and role = 'user';
  if not found then raise exception 'Only customer accounts can be suspended'; end if;
  insert into public.audit_logs (actor_id, actor, action, resource_type, resource_id, detail)
  values (p_actor, p_actor_label, 'customer.status', 'profile', p_user::text, p_status);
end $$;

/* ------------------------------------------------------------------ */
/* Rate limiting (shared by every server instance)                     */
/* ------------------------------------------------------------------ */

-- Counts one attempt against each window. Returns 0 when allowed, otherwise seconds to wait.
create or replace function public.rate_limit_hit(p_scope text, p_keys text[], p_limits integer[], p_windows integer[]) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  r record;
  v_hits integer;
  v_start timestamptz;
  v_wait integer := 0;
begin
  for r in select k.key, l.lim, w.win
    from unnest(p_keys) with ordinality k(key, n) join unnest(p_limits) with ordinality l(lim, n) using (n) join unnest(p_windows) with ordinality w(win, n) using (n)
    order by k.key, w.win
  loop
    insert into private.rate_limits as t (key, window_seconds, window_start, hits)
    values (p_scope || ':' || r.key, r.win, now(), 1)
    on conflict (key, window_seconds) do update set
      hits = case when t.window_start <= now() - make_interval(secs => t.window_seconds) then 1 else least(t.hits, 1000000) + 1 end,
      window_start = case when t.window_start <= now() - make_interval(secs => t.window_seconds) then now() else t.window_start end
    returning t.hits, t.window_start into v_hits, v_start;
    if v_hits > r.lim then
      v_wait := greatest(v_wait, least(ceil(extract(epoch from v_start + make_interval(secs => r.win) - now()))::integer, r.win), 1);
      if v_hits = r.lim + 1 then
        insert into public.audit_logs (action, resource_type, resource_id, metadata)
        values ('security.rate_limited', 'rate_limit', p_scope, jsonb_build_object('limit', r.lim, 'window_seconds', r.win));
      end if;
    end if;
  end loop;
  if random() < 0.01 then
    delete from private.rate_limits where window_start < now() - make_interval(secs => window_seconds);
  end if;
  return v_wait;
end $$;

/* ------------------------------------------------------------------ */
/* Pricing and orders                                                  */
/* ------------------------------------------------------------------ */

-- Prices a basket from the database. The browser only ever supplies ids, options and quantities.
-- With p_lock the stock and coupon rows stay locked until the transaction ends.
create or replace function private.price_basket(p_user uuid, p_items jsonb, p_coupon text, p_delivery text, p_payment text, p_lock boolean) returns jsonb
language plpgsql set search_path = '' as $$
declare
  rules jsonb;
  v_lines jsonb;
  v_problems jsonb;
  v_subtotal numeric(12, 2);
  v_discount numeric(12, 2) := 0;
  v_shipping numeric(12, 2);
  v_fees numeric(12, 2) := 0;
  v_free boolean;
  c public.coupons;
  v_code text := upper(trim(coalesce(p_coupon, '')));
  v_coupon_error text := '';
begin
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) not between 1 and 50 then
    return jsonb_build_object('ok', false, 'error', 'empty');
  end if;
  select value into rules from public.site_settings where key = 'commerce';
  if rules is null then return jsonb_build_object('ok', false, 'error', 'store_not_ready'); end if;

  if p_lock then
    -- Always in id order, so two checkouts can't deadlock.
    perform 1 from public.product_inventory i
    where i.id in (
      select v.inventory_id from jsonb_array_elements(p_items) e
      join public.product_variants v on v.active and v.product_id = e ->> 'productId' and v.size = e ->> 'size' and v.color = e ->> 'color')
    order by i.id for update;
  end if;

  with req as (
    select e ->> 'productId' as product_id, e ->> 'size' as size, e ->> 'color' as color, sum((e ->> 'quantity')::integer)::integer as quantity, min(n) as n
    from jsonb_array_elements(p_items) with ordinality x(e, n) group by 1, 2, 3
  ), priced as (
    select req.*, v.id as variant_id, v.inventory_id, coalesce(nullif(v.sku, ''), p.sku) as sku, p.name, p.slug,
      case when p.sale_price < p.price then p.sale_price else p.price end as unit_price,
      p.price as list_price,
      coalesce((select src from public.product_images where product_images.product_id = p.id order by position limit 1), '') as image,
      i.quantity as available,
      sum(req.quantity) over (partition by v.inventory_id) as wanted
    from req
    left join public.products p on p.id = req.product_id and p.status = 'published' and (p.publish_at is null or p.publish_at <= now())
    left join public.product_variants v on v.product_id = p.id and v.size = req.size and v.color = req.color and v.active
    left join public.product_inventory i on i.id = v.inventory_id
  )
  select
    jsonb_agg(jsonb_build_object('productId', product_id, 'size', size, 'color', color, 'quantity', quantity, 'variantId', variant_id, 'inventoryId', inventory_id,
      'sku', sku, 'name', name, 'slug', slug, 'image', image, 'unitPrice', unit_price, 'listPrice', list_price, 'available', available) order by n),
    jsonb_agg(jsonb_build_object('productId', product_id, 'size', size, 'color', color, 'available', coalesce(available, 0),
      'reason', case when variant_id is null then 'unavailable' when quantity not between 1 and 10 then 'quantity' else 'stock' end) order by n)
      filter (where variant_id is null or quantity not between 1 and 10 or wanted > available),
    sum(unit_price * quantity)
  into v_lines, v_problems, v_subtotal from priced;

  if v_problems is not null then
    return jsonb_build_object('ok', false, 'error', 'items', 'problems', v_problems, 'lines', v_lines);
  end if;

  v_free := v_subtotal >= (rules ->> 'freeShippingThreshold')::numeric;

  if v_code <> '' then
    if p_lock then
      select * into c from public.coupons where code = v_code for update;
    else
      select * into c from public.coupons where code = v_code;
    end if;
    if c.code is null
      or (exists (select 1 from public.campaigns where coupon_code = v_code)
        and not exists (select 1 from public.campaigns where coupon_code = v_code and enabled and (starts_at is null or starts_at <= now()) and (ends_at is null or ends_at > now()))) then
      v_coupon_error := 'invalid';
    elsif not c.active or c.expires_at <= now() then v_coupon_error := 'expired';
    elsif v_subtotal < c.min_subtotal then v_coupon_error := 'minimum';
    elsif c.usage_limit is not null and (select count(*) from public.coupon_redemptions where coupon_code = v_code and status <> 'released') >= c.usage_limit then v_coupon_error := 'used_up';
    elsif p_user is not null and c.per_user_limit is not null and (select count(*) from public.coupon_redemptions where coupon_code = v_code and user_id = p_user and status <> 'released') >= c.per_user_limit then v_coupon_error := 'already_used';
    elsif p_user is not null and c.first_order_only and exists (select 1 from public.orders where user_id = p_user and status <> 'cancelled') then v_coupon_error := 'first_order';
    end if;
    if v_coupon_error <> '' then
      return jsonb_build_object('ok', false, 'error', 'coupon', 'reason', v_coupon_error, 'minSubtotal', c.min_subtotal, 'subtotal', v_subtotal);
    end if;
    if c.type = 'percent' then v_discount := round(v_subtotal * c.value / 100);
    elsif c.type = 'flat' then v_discount := c.value;
    else v_free := true;
    end if;
    v_discount := least(v_discount, coalesce(c.max_discount, v_discount), v_subtotal);
  end if;

  v_shipping := case when v_free then 0 else (rules ->> 'shippingFee')::numeric end;
  if p_delivery = 'priority' then v_fees := v_fees + (rules ->> 'priorityFee')::numeric; end if;
  if p_payment = 'cod' then
    if not coalesce((rules ->> 'codEnabled')::boolean, false) then return jsonb_build_object('ok', false, 'error', 'cod_disabled'); end if;
    v_fees := v_fees + (rules ->> 'codFee')::numeric;
  end if;

  return jsonb_build_object('ok', true, 'lines', v_lines, 'subtotal', v_subtotal, 'discount', v_discount, 'shipping', v_shipping, 'fees', v_fees,
    'total', v_subtotal - v_discount + v_shipping + v_fees,
    'coupon', case when c.code is null then null else jsonb_build_object('code', c.code, 'description', c.description, 'type', c.type) end);
end $$;

create or replace function public.quote_order(p_user uuid, p_items jsonb, p_coupon text, p_delivery text, p_payment text) returns jsonb
language sql stable set search_path = '' as $$
  select private.price_basket(p_user, p_items, p_coupon, p_delivery, p_payment, false);
$$;

create or replace function public.create_order(
  p_user uuid, p_key uuid, p_items jsonb, p_coupon text, p_delivery text, p_payment text,
  p_contact jsonb, p_address jsonb, p_expected_total numeric
) returns jsonb
language plpgsql set search_path = '' as $$
declare
  q jsonb;
  o public.orders;
  v_coupon text;
begin
  -- One order at a time per customer: makes a double click or retry return the first order.
  perform pg_advisory_xact_lock(hashtextextended(p_user::text, 1));
  select * into o from public.orders where user_id = p_user and idempotency_key = p_key;
  if found then
    return jsonb_build_object('ok', true, 'repeated', true, 'id', o.id, 'number', o.number, 'total', o.total, 'status', o.status, 'payment', o.payment_method);
  end if;
  if not exists (select 1 from public.profiles where id = p_user and account_status = 'active') then
    return jsonb_build_object('ok', false, 'error', 'account');
  end if;
  if (select count(*) from public.orders where user_id = p_user and status = 'pending') >= 5 then
    return jsonb_build_object('ok', false, 'error', 'too_many_pending');
  end if;

  q := private.price_basket(p_user, p_items, p_coupon, p_delivery, p_payment, true);
  if not (q ->> 'ok')::boolean then return q; end if;
  if (q ->> 'total')::numeric <> p_expected_total then
    return q || jsonb_build_object('ok', false, 'error', 'price_changed');
  end if;
  v_coupon := q -> 'coupon' ->> 'code';

  insert into public.orders (user_id, idempotency_key, customer_name, email, phone, shipping_address, delivery, payment_method, subtotal, discount, shipping, fees, total, coupon_code, expires_at)
  values (p_user, p_key, p_contact ->> 'name', p_contact ->> 'email', p_contact ->> 'phone', p_address, p_delivery, p_payment,
    (q ->> 'subtotal')::numeric, (q ->> 'discount')::numeric, (q ->> 'shipping')::numeric, (q ->> 'fees')::numeric, (q ->> 'total')::numeric, v_coupon,
    case when p_payment = 'razorpay' then now() + interval '30 minutes' end)
  returning * into o;

  insert into public.order_items (order_id, product_id, variant_id, inventory_id, name, slug, sku, image, size, color, unit_price, quantity)
  select o.id, l ->> 'productId', l ->> 'variantId', l ->> 'inventoryId', l ->> 'name', l ->> 'slug', l ->> 'sku', l ->> 'image', l ->> 'size', l ->> 'color', (l ->> 'unitPrice')::numeric, (l ->> 'quantity')::integer
  from jsonb_array_elements(q -> 'lines') l;

  update public.product_inventory i set quantity = i.quantity - s.quantity
  from (select inventory_id, sum(quantity) as quantity from public.order_items where order_id = o.id group by 1) s where i.id = s.inventory_id;

  if v_coupon is not null then
    insert into public.coupon_redemptions (order_id, coupon_code, user_id, amount) values (o.id, v_coupon, p_user, o.discount);
  end if;
  insert into public.payments (order_id, provider, amount, currency) values (o.id, p_payment, o.total, o.currency);
  insert into public.order_status_history (order_id, status, note, actor_id)
  values (o.id, 'pending', case when p_payment = 'cod' then 'Order received. We will confirm it shortly.' else 'Waiting for payment.' end, p_user);

  return jsonb_build_object('ok', true, 'repeated', false, 'id', o.id, 'number', o.number, 'total', o.total, 'status', o.status, 'payment', o.payment_method);
end $$;

-- Remembers the Razorpay order. Returns the one already stored if two requests race.
create or replace function public.attach_provider_order(p_order uuid, p_provider_order_id text) returns text
language plpgsql set search_path = '' as $$
declare v text;
begin
  update public.payments set provider_order_id = p_provider_order_id where order_id = p_order and provider = 'razorpay' and provider_order_id is null;
  select provider_order_id into v from public.payments where order_id = p_order;
  return v;
end $$;

-- Puts an order's pieces back. The caller must hold the order row lock.
create or replace function private.restock_order(p_order uuid) returns void
language plpgsql set search_path = '' as $$
begin
  perform 1 from public.product_inventory where id in (select inventory_id from public.order_items where order_id = p_order) order by id for update;
  update public.product_inventory i set quantity = i.quantity + s.quantity
  from (select inventory_id, sum(quantity) as quantity from public.order_items where order_id = p_order group by 1) s where i.id = s.inventory_id;
end $$;

create or replace function private.cancel_order(o public.orders, p_note text, p_reason text, p_actor uuid) returns void
language plpgsql set search_path = '' as $$
begin
  perform private.restock_order(o.id);
  update public.coupon_redemptions set status = 'released' where order_id = o.id;
  update public.orders set status = 'cancelled', cancel_reason = p_reason, expires_at = null,
    payment_status = case when o.payment_status = 'paid' then 'refund_due' else 'void' end where id = o.id;
  insert into public.order_status_history (order_id, status, note, actor_id) values (o.id, 'cancelled', p_note, p_actor);
end $$;

-- Gives back stock held by online orders that were never paid. Run by pg_cron and before each checkout.
create or replace function public.release_expired_orders() returns integer
language plpgsql set search_path = '' as $$
declare o public.orders; n integer := 0;
begin
  for o in select * from public.orders where status = 'pending' and expires_at < now() order by id limit 50 for update skip locked loop
    perform private.cancel_order(o, 'Payment was not completed in time.', 'expired', null);
    n := n + 1;
  end loop;
  return n;
end $$;

create or replace function public.cancel_my_order(p_user uuid, p_order uuid) returns boolean
language plpgsql set search_path = '' as $$
declare o public.orders;
begin
  select * into o from public.orders where id = p_order and user_id = p_user for update;
  if not found or o.status <> 'pending' then return false; end if;
  perform private.cancel_order(o, 'Cancelled by the customer.', 'customer', p_user);
  return true;
end $$;

-- Allowed moves for staff. An unpaid online order can't be confirmed by hand: only a verified payment does that.
create or replace function public.set_order_status(p_order uuid, p_from text, p_to text, p_note text, p_restock boolean, p_actor uuid, p_actor_label text) returns text
language plpgsql set search_path = '' as $$
declare o public.orders;
begin
  select * into o from public.orders where id = p_order for update;
  if not found then return 'not_found'; end if;
  if o.status <> p_from then return 'stale'; end if;
  if not (case o.status
      when 'pending' then p_to in ('confirmed', 'cancelled')
      when 'confirmed' then p_to in ('processing', 'cancelled')
      when 'processing' then p_to in ('shipped', 'cancelled')
      when 'shipped' then p_to in ('delivered', 'returned')
      when 'delivered' then p_to = 'returned'
      else false end) then return 'not_allowed'; end if;
  if p_to = 'confirmed' and o.payment_method = 'razorpay' and o.payment_status <> 'paid' then return 'unpaid'; end if;

  if p_to = 'cancelled' then
    perform private.cancel_order(o, coalesce(nullif(p_note, ''), 'Cancelled by the store.'), 'store', p_actor);
  else
    if p_to = 'returned' and p_restock then perform private.restock_order(o.id); end if;
    update public.orders set status = p_to,
      payment_status = case
        when p_to = 'delivered' and o.payment_method = 'cod' then 'paid'
        when p_to = 'returned' and o.payment_status = 'paid' then 'refund_due'
        when p_to = 'returned' and o.payment_status = 'pending' then 'void'
        else o.payment_status end
    where id = o.id;
    if p_to = 'delivered' and o.payment_method = 'cod' then
      update public.payments set status = 'captured', verified = true, captured_at = now() where order_id = o.id;
    end if;
    if p_to = 'confirmed' then update public.coupon_redemptions set status = 'redeemed' where order_id = o.id; end if;
    insert into public.order_status_history (order_id, status, note, actor_id) values (o.id, p_to, coalesce(p_note, ''), p_actor);
  end if;
  insert into public.audit_logs (actor_id, actor, action, resource_type, resource_id, detail)
  values (p_actor, p_actor_label, 'order.status', 'order', o.id::text, o.number || ': ' || o.status || ' → ' || p_to);
  return 'ok';
end $$;

-- Cash refunds are paid by hand, so staff record them. Razorpay refunds arrive by webhook.
create or replace function public.mark_cod_refunded(p_order uuid, p_actor uuid, p_actor_label text) returns boolean
language plpgsql set search_path = '' as $$
declare o public.orders;
begin
  select * into o from public.orders where id = p_order for update;
  if not found or o.payment_method <> 'cod' or o.payment_status <> 'refund_due' then return false; end if;
  update public.orders set payment_status = 'refunded' where id = o.id;
  update public.payments set status = 'refunded', refunded_amount = amount where order_id = o.id;
  insert into public.audit_logs (actor_id, actor, action, resource_type, resource_id, detail) values (p_actor, p_actor_label, 'order.refund', 'order', o.id::text, o.number);
  return true;
end $$;

/* ------------------------------------------------------------------ */
/* Payments                                                            */
/* ------------------------------------------------------------------ */

-- Records a captured payment exactly once. Only called with a signature the server has verified.
create or replace function public.confirm_payment(p_provider_order_id text, p_provider_payment_id text, p_amount numeric, p_currency text, p_method text) returns text
language plpgsql set search_path = '' as $$
declare
  o public.orders;
  pay public.payments;
begin
  select ord.* into o from public.orders ord join public.payments p on p.order_id = ord.id where p.provider_order_id = p_provider_order_id for update of ord;
  if not found then return 'unknown_order'; end if;
  select * into pay from public.payments where order_id = o.id for update;
  if pay.status in ('captured', 'refunded') then
    if pay.provider_payment_id is distinct from p_provider_payment_id then
      insert into public.audit_logs (action, resource_type, resource_id, detail) values ('payment.duplicate', 'order', o.id::text, o.number || ' was paid twice: ' || p_provider_payment_id);
      return 'duplicate_payment';
    end if;
    return 'already_confirmed';
  end if;
  if p_amount <> pay.amount or p_currency <> pay.currency then
    insert into public.audit_logs (action, resource_type, resource_id, detail) values ('payment.amount_mismatch', 'order', o.id::text, o.number);
    return 'amount_mismatch';
  end if;

  update public.payments set provider_payment_id = p_provider_payment_id, status = 'captured', verified = true, method = left(coalesce(p_method, ''), 40), failure_reason = '', captured_at = now() where id = pay.id;

  if o.status = 'pending' then
    update public.orders set status = 'confirmed', payment_status = 'paid', expires_at = null where id = o.id;
    update public.coupon_redemptions set status = 'redeemed' where order_id = o.id;
    insert into public.order_status_history (order_id, status, note) values (o.id, 'confirmed', 'Payment received. Your order is confirmed.');
    return 'confirmed';
  end if;

  -- The money arrived after the hold on the stock had ended: take the pieces again if they're still there.
  if o.status = 'cancelled' and o.cancel_reason = 'expired' then
    perform 1 from public.product_inventory where id in (select inventory_id from public.order_items where order_id = o.id) order by id for update;
    if not exists (
      select 1 from (select inventory_id, sum(quantity) as quantity from public.order_items where order_id = o.id group by 1) s
      left join public.product_inventory i on i.id = s.inventory_id where coalesce(i.quantity, 0) < s.quantity) then
      update public.product_inventory i set quantity = i.quantity - s.quantity
      from (select inventory_id, sum(quantity) as quantity from public.order_items where order_id = o.id group by 1) s where i.id = s.inventory_id;
      update public.orders set status = 'confirmed', payment_status = 'paid', cancel_reason = '' where id = o.id;
      update public.coupon_redemptions set status = 'redeemed' where order_id = o.id;
      insert into public.order_status_history (order_id, status, note) values (o.id, 'confirmed', 'Payment received. Your order is confirmed.');
      return 'confirmed';
    end if;
  end if;

  update public.orders set payment_status = 'refund_due' where id = o.id;
  insert into public.order_status_history (order_id, status, note) values (o.id, o.status, 'Payment arrived after the order was cancelled. A refund is due.');
  insert into public.audit_logs (action, resource_type, resource_id, detail) values ('payment.refund_due', 'order', o.id::text, o.number);
  return 'refund_due';
end $$;

-- One webhook delivery = one transaction. A repeated event id is ignored.
create or replace function public.process_payment_event(p_event_id text, p_type text, p_provider_order_id text, p_provider_payment_id text, p_amount numeric, p_currency text, p_method text, p_reason text) returns text
language plpgsql set search_path = '' as $$
declare
  v_event bigint;
  v_outcome text := 'ignored';
  v_order uuid;
begin
  insert into public.payment_events (event_id, event_type, provider_order_id, provider_payment_id, amount)
  values (p_event_id, p_type, coalesce(p_provider_order_id, ''), coalesce(p_provider_payment_id, ''), p_amount)
  on conflict (provider, event_id) do nothing returning id into v_event;
  if v_event is null then return 'duplicate_event'; end if;

  if p_type in ('payment.captured', 'order.paid') then
    v_outcome := public.confirm_payment(p_provider_order_id, p_provider_payment_id, p_amount, p_currency, p_method);
  elsif p_type = 'payment.failed' then
    select ord.id into v_order from public.orders ord join public.payments p on p.order_id = ord.id where p.provider_order_id = p_provider_order_id for update of ord;
    update public.payments set status = 'failed', failure_reason = left(coalesce(p_reason, ''), 200) where order_id = v_order and status in ('created', 'failed');
    if found then
      -- The order stays open so the customer can try again until the hold ends.
      update public.orders set payment_status = 'failed' where id = v_order and status = 'pending';
      v_outcome := 'failed';
    end if;
  elsif p_type = 'refund.processed' then
    select ord.id into v_order from public.orders ord join public.payments p on p.order_id = ord.id where p.provider_payment_id = p_provider_payment_id for update of ord;
    update public.payments set refunded_amount = least(amount, refunded_amount + p_amount), status = case when refunded_amount + p_amount >= amount then 'refunded' else status end where order_id = v_order;
    if found then
      update public.orders set payment_status = 'refunded' where id = v_order and exists (select 1 from public.payments where order_id = v_order and status = 'refunded');
      v_outcome := 'refunded';
    end if;
  end if;

  update public.payment_events set outcome = v_outcome where id = v_event;
  return v_outcome;
end $$;

/* ------------------------------------------------------------------ */
/* Stock                                                               */
/* ------------------------------------------------------------------ */

-- p_expected is the number the admin was looking at, so an order placed meanwhile isn't overwritten.
create or replace function public.set_inventory(p_id text, p_quantity integer, p_expected integer, p_actor uuid, p_actor_label text) returns integer
language plpgsql set search_path = '' as $$
declare v integer;
begin
  select quantity into v from public.product_inventory where id = p_id for update;
  if v is null then return null; end if;
  if v <> p_expected then return v; end if;
  update public.product_inventory set quantity = p_quantity where id = p_id;
  insert into public.audit_logs (actor_id, actor, action, resource_type, resource_id, detail)
  values (p_actor, p_actor_label, 'inventory.update', 'inventory', p_id, v || ' → ' || p_quantity);
  return p_quantity;
end $$;

/* ------------------------------------------------------------------ */
/* Publishing: website document → relational tables, one transaction   */
/* ------------------------------------------------------------------ */

create or replace function private.ts(v text) returns timestamptz
language sql stable set search_path = '' as $$ select nullif(v, '')::timestamptz $$;

create or replace function private.project_content(doc jsonb, p_actor uuid, p_actor_label text) returns void
language plpgsql set search_path = '' as $$
begin
  -- Categories
  insert into public.product_categories (slug, name, tagline, image, visible, position)
  select c ->> 'slug', c ->> 'name', coalesce(c ->> 'tagline', ''), coalesce(c ->> 'image', ''), coalesce((c ->> 'visible')::boolean, true), n
  from jsonb_array_elements(doc #> '{catalog,categories}') with ordinality x(c, n)
  on conflict (slug) do update set name = excluded.name, tagline = excluded.tagline, image = excluded.image, visible = excluded.visible, position = excluded.position;

  -- What changed, for the audit log
  insert into public.audit_logs (actor_id, actor, action, resource_type, resource_id, detail, metadata)
  select p_actor, p_actor_label,
    case when old.id is null then 'product.create' when old.price <> (p ->> 'price')::numeric or old.sale_price is distinct from (p ->> 'salePrice')::numeric then 'product.price' else 'product.update' end,
    'product', p ->> 'id', p ->> 'name',
    case when old.id is null then '{}'::jsonb else jsonb_build_object('price', jsonb_build_array(old.price, (p ->> 'price')::numeric), 'salePrice', jsonb_build_array(old.sale_price, (p ->> 'salePrice')::numeric), 'status', jsonb_build_array(old.status, p ->> 'status')) end
  from jsonb_array_elements(doc #> '{catalog,products}') p
  left join public.products old on old.id = p ->> 'id' and old.status <> 'archived'
  where old.id is null or old.price <> (p ->> 'price')::numeric or old.sale_price is distinct from (p ->> 'salePrice')::numeric
    or old.status <> p ->> 'status' or old.name <> p ->> 'name' or old.description <> p ->> 'description' or old.slug <> p ->> 'slug';
  insert into public.audit_logs (actor_id, actor, action, resource_type, resource_id, detail)
  select p_actor, p_actor_label, 'product.delete', 'product', id, name from public.products
  where status <> 'archived' and id not in (select p ->> 'id' from jsonb_array_elements(doc #> '{catalog,products}') p);
  insert into public.audit_logs (actor_id, actor, action, resource_type, resource_id, detail)
  select p_actor, p_actor_label, 'coupon.create', 'coupon', c ->> 'code', coalesce(c ->> 'description', '')
  from jsonb_array_elements(doc #> '{marketing,coupons}') c where not exists (select 1 from public.coupons where code = c ->> 'code');
  insert into public.audit_logs (actor_id, actor, action, resource_type, resource_id)
  select p_actor, p_actor_label, 'theme.update', 'theme', '1' from public.theme_settings where value <> doc -> 'theme';

  -- Products. Removed ones are archived, because past orders and reviews refer to them.
  -- Archive everything first so addresses can move between products.
  update public.products set status = 'archived' where true;
  insert into public.products (id, slug, name, subtitle, description, category_slug, fabric, sku, price, sale_price, status, publish_at, is_featured, labels, tags, highlights, care, specs, seo, position, created_at)
  select p ->> 'id', p ->> 'slug', p ->> 'name', coalesce(p ->> 'subtitle', ''), coalesce(p ->> 'description', ''), p ->> 'category', coalesce(p ->> 'fabric', ''), coalesce(p ->> 'sku', ''),
    (p ->> 'price')::numeric, (p ->> 'salePrice')::numeric, coalesce(p ->> 'status', 'published'), private.ts(p ->> 'publishAt'), coalesce((p ->> 'isFeatured')::boolean, false),
    array(select jsonb_array_elements_text(coalesce(p -> 'labels', '[]'))), array(select jsonb_array_elements_text(coalesce(p -> 'tags', '[]'))),
    coalesce(p -> 'highlights', '[]'), coalesce(p -> 'care', '[]'), coalesce(p -> 'specs', '{}'), coalesce(p -> 'seo', '{}'), n, coalesce(private.ts(p ->> 'createdAt'), now())
  from jsonb_array_elements(doc #> '{catalog,products}') with ordinality x(p, n)
  on conflict (id) do update set slug = excluded.slug, name = excluded.name, subtitle = excluded.subtitle, description = excluded.description, category_slug = excluded.category_slug,
    fabric = excluded.fabric, sku = excluded.sku, price = excluded.price, sale_price = excluded.sale_price, status = excluded.status, publish_at = excluded.publish_at,
    is_featured = excluded.is_featured, labels = excluded.labels, tags = excluded.tags, highlights = excluded.highlights, care = excluded.care, specs = excluded.specs,
    seo = excluded.seo, position = excluded.position, created_at = excluded.created_at, updated_at = now();
  delete from public.product_categories where slug not in (select c ->> 'slug' from jsonb_array_elements(doc #> '{catalog,categories}') c);

  delete from public.product_images where true;
  insert into public.product_images (product_id, position, src, alt)
  select p ->> 'id', n, i ->> 'src', coalesce(i ->> 'alt', '') from jsonb_array_elements(doc #> '{catalog,products}') p, jsonb_array_elements(p -> 'images') with ordinality x(i, n);
  delete from public.product_colors where true;
  insert into public.product_colors (product_id, name, hex, position)
  select p ->> 'id', c ->> 'name', c ->> 'hex', n from jsonb_array_elements(doc #> '{catalog,products}') p, jsonb_array_elements(p -> 'colors') with ordinality x(c, n)
  on conflict do nothing;
  delete from public.product_badges where true;
  insert into public.product_badges (product_id, kind, label, background, foreground)
  select p ->> 'id', b.kind, b.label, b.bg, b.fg from jsonb_array_elements(doc #> '{catalog,products}') p,
    lateral (values
      ('new', coalesce((p ->> 'isNewArrival')::boolean, false), '', '', ''),
      ('bestseller', coalesce((p ->> 'isBestseller')::boolean, false), '', '', ''),
      ('trending', coalesce(p -> 'labels' ? 'trending', false), '', '', ''),
      ('limited', coalesce(p -> 'labels' ? 'limited', false), '', '', ''),
      ('exclusive', coalesce(p -> 'labels' ? 'exclusive', false), '', '', ''),
      ('custom', coalesce(p #>> '{customBadge,text}', '') <> '', coalesce(p #>> '{customBadge,text}', ''), coalesce(p #>> '{customBadge,bg}', ''), coalesce(p #>> '{customBadge,fg}', ''))
    ) b(kind, is_on, label, bg, fg) where b.is_on;

  -- Variants and their stock rows. Products without variants share one stock row across sizes and colours.
  create temporary table tmp_variants on commit drop as
  select p ->> 'id' as product_id, (p ->> 'id') || ':' || (v ->> 'id') as id, (p ->> 'id') || ':' || (v ->> 'id') as inventory_id,
    v ->> 'size' as size, coalesce(nullif(v ->> 'color', ''), 'Default') as color, coalesce(v ->> 'sku', '') as sku, coalesce((v ->> 'stock')::integer, 0) as stock
  from jsonb_array_elements(doc #> '{catalog,products}') p, jsonb_array_elements(coalesce(p -> 'variants', '[]')) v
  union all
  select p ->> 'id', (p ->> 'id') || ':' || s || ':' || c.name, p ->> 'id', s, c.name, '', coalesce((p ->> 'stock')::integer, 0)
  from jsonb_array_elements(doc #> '{catalog,products}') p, jsonb_array_elements_text(p -> 'sizes') s,
    lateral (select x ->> 'name' as name from jsonb_array_elements(p -> 'colors') x union select 'Default' where jsonb_array_length(p -> 'colors') = 0) c
  where jsonb_array_length(coalesce(p -> 'variants', '[]')) = 0;

  insert into public.product_inventory (id, product_id, quantity)
  select inventory_id, min(product_id), max(stock) from tmp_variants group by inventory_id
  on conflict (id) do nothing;
  update public.product_variants set active = false where active;
  insert into public.product_variants (id, product_id, inventory_id, size, color, sku, active)
  select id, product_id, inventory_id, size, color, sku, true from tmp_variants
  on conflict (id) do update set inventory_id = excluded.inventory_id, size = excluded.size, color = excluded.color, sku = excluded.sku, active = true;
  drop table tmp_variants;

  -- Collections
  delete from public.collections where slug not in (select c ->> 'slug' from jsonb_array_elements(doc #> '{catalog,collections}') c);
  insert into public.collections (slug, name, description, image, banner, portrait, visible, layout, seo, position)
  select c ->> 'slug', c ->> 'name', coalesce(c ->> 'description', ''), coalesce(c ->> 'image', ''), coalesce(c ->> 'banner', ''), coalesce(c ->> 'portrait', ''),
    coalesce((c ->> 'visible')::boolean, true), coalesce(c ->> 'layout', 'auto'), coalesce(c -> 'seo', '{}'), n
  from jsonb_array_elements(doc #> '{catalog,collections}') with ordinality x(c, n)
  on conflict (slug) do update set name = excluded.name, description = excluded.description, image = excluded.image, banner = excluded.banner, portrait = excluded.portrait,
    visible = excluded.visible, layout = excluded.layout, seo = excluded.seo, position = excluded.position;
  delete from public.collection_products where true;
  insert into public.collection_products (collection_slug, product_id, position)
  select c ->> 'slug', pid, n from jsonb_array_elements(doc #> '{catalog,collections}') c, jsonb_array_elements_text(c -> 'productIds') with ordinality x(pid, n)
  where exists (select 1 from public.products where id = pid) on conflict do nothing;

  -- Coupons. Removed ones are switched off, because past redemptions refer to them.
  update public.coupons set active = false where code not in (select c ->> 'code' from jsonb_array_elements(doc #> '{marketing,coupons}') c);
  insert into public.coupons (code, description, type, value, min_subtotal, max_discount, usage_limit, per_user_limit, first_order_only, expires_at, active)
  select c ->> 'code', coalesce(c ->> 'description', ''), c ->> 'type', coalesce((c ->> 'value')::numeric, 0), coalesce((c ->> 'minSubtotal')::numeric, 0),
    nullif((c ->> 'maxDiscount')::numeric, 0), nullif((c ->> 'usageLimit')::integer, 0), nullif((c ->> 'perUserLimit')::integer, 0), coalesce((c ->> 'firstOrderOnly')::boolean, false),
    -- A plain date means "until the end of that day in India".
    case when c ->> 'expiresAt' ~ '^\d{4}-\d{2}-\d{2}$' then ((c ->> 'expiresAt')::date + 1)::timestamp at time zone 'Asia/Kolkata' else private.ts(c ->> 'expiresAt') end,
    coalesce((c ->> 'active')::boolean, true)
  from jsonb_array_elements(doc #> '{marketing,coupons}') c
  on conflict (code) do update set description = excluded.description, type = excluded.type, value = excluded.value, min_subtotal = excluded.min_subtotal, max_discount = excluded.max_discount,
    usage_limit = excluded.usage_limit, per_user_limit = excluded.per_user_limit, first_order_only = excluded.first_order_only, expires_at = excluded.expires_at, active = excluded.active, updated_at = now();

  delete from public.campaigns where true;
  insert into public.campaigns (id, name, kind, enabled, starts_at, ends_at, coupon_code, landing_page, collection_slug, section_id, announcement_text, notes)
  select c ->> 'id', c ->> 'name', coalesce(c ->> 'kind', 'banner'), coalesce((c ->> 'enabled')::boolean, true), private.ts(c ->> 'startsAt'), private.ts(c ->> 'endsAt'), coalesce(c ->> 'couponCode', ''),
    coalesce(c ->> 'landingPage', ''), coalesce(c ->> 'collection', ''), coalesce(c ->> 'sectionId', ''), coalesce(c ->> 'announcementText', ''), coalesce(c ->> 'notes', '')
  from jsonb_array_elements(doc #> '{marketing,campaigns}') c on conflict do nothing;

  -- Website
  insert into public.site_settings (key, value)
  select key, value from jsonb_each(doc -> 'settings') union all select 'badges', doc -> 'badges' union all select 'header', (doc -> 'header') - 'navigation'
  on conflict (key) do update set value = excluded.value, updated_at = now();
  insert into public.theme_settings (id, value) values (1, doc -> 'theme') on conflict (id) do update set value = excluded.value, updated_at = now();
  insert into public.footer_config (id, value) values (1, doc -> 'footer') on conflict (id) do update set value = excluded.value, updated_at = now();

  delete from public.pages where true;
  insert into public.pages (id, slug, kind, title, visible, seo, position)
  select p ->> 'id', p ->> 'slug', p ->> 'kind', p ->> 'title', coalesce((p ->> 'visible')::boolean, true), coalesce(p -> 'seo', '{}'), n
  from jsonb_array_elements(doc -> 'pages') with ordinality x(p, n);
  insert into public.page_sections (id, page_id, type, name, visible, position, starts_at, ends_at, settings, style)
  select s ->> 'id', p ->> 'id', s ->> 'type', coalesce(s ->> 'name', ''), coalesce((s ->> 'visible')::boolean, true), n, private.ts(s ->> 'startsAt'), private.ts(s ->> 'endsAt'), coalesce(s -> 'settings', '{}'), coalesce(s -> 'style', '{}')
  from jsonb_array_elements(doc -> 'pages') p, jsonb_array_elements(p -> 'sections') with ordinality x(s, n);

  delete from public.navigation_menus where true;
  insert into public.navigation_menus (id, name) values ('header', 'Header'), ('footer', 'Footer');
  insert into public.navigation_items (menu_id, id, label, href, type, visible, position)
  select 'header', i ->> 'id', i ->> 'label', coalesce(i ->> 'href', ''), coalesce(i ->> 'type', 'link'), coalesce((i ->> 'visible')::boolean, true), n
  from jsonb_array_elements(doc #> '{header,navigation}') with ordinality x(i, n)
  union all
  select 'footer', c ->> 'id', c ->> 'title', '', 'column', true, n from jsonb_array_elements(doc #> '{footer,columns}') with ordinality x(c, n)
  on conflict do nothing;
  insert into public.navigation_items (menu_id, id, parent_id, label, href, type, visible, position)
  select 'header', (i ->> 'id') || '/' || (k ->> 'id'), i ->> 'id', k ->> 'label', k ->> 'href', 'link', coalesce((k ->> 'visible')::boolean, true), n
  from jsonb_array_elements(doc #> '{header,navigation}') i, jsonb_array_elements(coalesce(i -> 'children', '[]')) with ordinality x(k, n)
  union all
  select 'footer', (c ->> 'id') || '/' || (l ->> 'id'), c ->> 'id', l ->> 'label', l ->> 'href', 'link', true, n
  from jsonb_array_elements(doc #> '{footer,columns}') c, jsonb_array_elements(coalesce(c -> 'links', '[]')) with ordinality x(l, n)
  on conflict do nothing;

  delete from public.announcement_messages where true;
  insert into public.announcement_messages (id, message, href, starts_at, ends_at, position)
  select m ->> 'id', m ->> 'text', coalesce(m ->> 'href', ''), private.ts(m ->> 'startsAt'), private.ts(m ->> 'endsAt'), n
  from jsonb_array_elements(doc #> '{header,announcementBar,messages}') with ordinality x(m, n) on conflict do nothing;
end $$;

-- Same contract as before (p_actor, p_note), now with the acting user and the projection.
drop function if exists public.cms_publish(text, text);
create or replace function public.cms_publish(p_actor text, p_note text, p_actor_id uuid default null)
returns table (id uuid, published_at timestamptz, revision integer)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare d public.cms_documents; v_id uuid := gen_random_uuid();
begin
  perform pg_advisory_xact_lock(hashtextextended('vetrillai.cms_publish', 0));
  select * into d from public.cms_documents where cms_documents.id = 'draft' for update;
  if not found then
    select * into d from public.cms_documents where cms_documents.id = 'published';
    if not found then return; end if;
  end if;
  insert into public.cms_documents (id, content, revision, updated_at, updated_by)
  values ('published', d.content, d.revision, now(), p_actor)
  on conflict (id) do update set content = excluded.content, revision = excluded.revision, updated_at = now(), updated_by = excluded.updated_by;
  insert into public.cms_versions (id, content, revision, note, published_by) values (v_id, d.content, d.revision, left(coalesce(p_note, ''), 200), p_actor);
  perform private.project_content(d.content, p_actor_id, p_actor);
  perform private.emit('admin', 'published', jsonb_build_object('revision', d.revision));
  return query select v_id, now(), d.revision;
end $$;

-- Tells open shop pages to refresh. Called once the website's cache was cleared, not inside
-- cms_publish: a visitor who refreshed in between would be served the old page again.
create or replace function public.announce_content() returns void
language sql security definer set search_path = '' as $$
  select private.emit('store', 'content', '{}'::jsonb);
$$;

/* ------------------------------------------------------------------ */
/* Admin reporting                                                     */
/* ------------------------------------------------------------------ */

-- Revenue = total of orders that are currently paid (online payment verified, or cash order delivered).
create or replace function public.admin_dashboard(p_low_stock integer default 10) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'revenue', (select coalesce(sum(total), 0) from public.orders where payment_status = 'paid'),
    'paidOrders', (select count(*) from public.orders where payment_status = 'paid'),
    'orders', (select count(*) from public.orders),
    'pending', (select count(*) from public.orders where status = 'pending'),
    'toShip', (select count(*) from public.orders where status in ('confirmed', 'processing')),
    'refundsDue', (select count(*) from public.orders where payment_status = 'refund_due'),
    'customers', (select count(*) from public.profiles where role = 'user'),
    'products', (select count(*) from public.products where status = 'published'),
    'pendingReviews', (select count(*) from public.product_reviews where status = 'pending'),
    'newMessages', (select count(*) from public.contact_messages where status = 'new'),
    'recent', (select coalesce(jsonb_agg(r), '[]') from (select id, number, customer_name as "customerName", status, payment_status as "paymentStatus", total, created_at as "createdAt" from public.orders order by created_at desc limit 6) r),
    'lowStock', (select coalesce(jsonb_agg(r), '[]') from (
      select p.id as "productId", p.name, i.quantity, (select string_agg(distinct v.size || ' / ' || v.color, ', ') from public.product_variants v where v.inventory_id = i.id and v.active and i.id <> p.id) as option
      from public.product_inventory i join public.products p on p.id = i.product_id
      where p.status = 'published' and i.quantity < p_low_stock and exists (select 1 from public.product_variants v where v.inventory_id = i.id and v.active)
      order by i.quantity, p.name limit 8) r),
    'months', (select jsonb_agg(jsonb_build_object('month', to_char(m, 'Mon'), 'revenue', coalesce(s.revenue, 0), 'orders', coalesce(s.orders, 0)) order by m)
      from generate_series(date_trunc('month', now() at time zone 'Asia/Kolkata') - interval '5 months', date_trunc('month', now() at time zone 'Asia/Kolkata'), interval '1 month') m
      left join lateral (select sum(total) filter (where payment_status = 'paid') as revenue, count(*) as orders from public.orders
        where created_at >= m at time zone 'Asia/Kolkata' and created_at < (m + interval '1 month') at time zone 'Asia/Kolkata' and status <> 'cancelled') s on true),
    'topProducts', (select coalesce(jsonb_agg(r), '[]') from (
      select i.product_id as "productId", max(i.name) as name, sum(i.quantity) as quantity, sum(i.line_total) as revenue
      from public.order_items i join public.orders o on o.id = i.order_id where o.payment_status = 'paid' group by i.product_id order by 3 desc limit 6) r)
  );
$$;

create or replace function public.admin_customers(p_search text, p_status text, p_sort text, p_limit integer, p_offset integer) returns jsonb
language sql stable set search_path = '' as $$
  with base as (
    select p.id, p.email, p.full_name, p.phone, p.role, p.account_status, p.created_at, p.last_sign_in_at,
      coalesce(s.orders, 0) as orders, coalesce(s.spent, 0) as spent
    from public.profiles p
    left join lateral (select count(*) as orders, sum(total) filter (where payment_status = 'paid') as spent from public.orders where user_id = p.id) s on true
    where (coalesce(p_status, 'all') = 'all' or p.account_status = p_status)
      and (coalesce(p_search, '') = '' or strpos(lower(p.email || ' ' || p.full_name || ' ' || p.phone), lower(p_search)) > 0)
  )
  select jsonb_build_object('total', (select count(*) from base), 'rows', coalesce((select jsonb_agg(r) from (
    select id, email, full_name as "fullName", phone, role, account_status as status, created_at as "createdAt", last_sign_in_at as "lastSignInAt", orders, spent from base
    order by case when p_sort = 'spent' then spent end desc nulls last, case when p_sort = 'orders' then orders end desc nulls last, case when p_sort = 'name' then lower(full_name) end, created_at desc
    limit least(greatest(p_limit, 1), 100) offset greatest(p_offset, 0)) r), '[]'));
$$;

-- Approved ratings per product, for the storefront.
create or replace function public.product_ratings() returns table (product_id text, rating numeric, reviews bigint)
language sql stable set search_path = '' as $$
  select product_id, round(avg(rating), 1), count(*) from public.product_reviews where status = 'approved' group by product_id;
$$;

/* ------------------------------------------------------------------ */
/* Views over the CMS tables that already existed                      */
/* ------------------------------------------------------------------ */

create or replace view public.homepage_config with (security_invoker = true) as
  select s.* from public.page_sections s join public.pages p on p.id = s.page_id where p.kind = 'home';
create or replace view public.promotional_banners with (security_invoker = true) as
  select s.* from public.page_sections s where s.type in ('promoBanner', 'promoGrid', 'videoBanner', 'countdown');
create or replace view public.content_versions with (security_invoker = true) as
  select id, revision, content, published_at as created_at, published_by as created_by from public.cms_versions;
create or replace view public.publish_history with (security_invoker = true) as
  select id, revision, note, published_at, published_by from public.cms_versions;
create or replace view public.media_assets with (security_invoker = true) as select * from public.cms_media;

/* ------------------------------------------------------------------ */
/* Row Level Security and grants                                       */
/* ------------------------------------------------------------------ */

do $$
declare
  t text;
  admin_only text[] := array['audit_logs', 'product_inventory', 'coupons', 'coupon_redemptions', 'payment_events', 'site_settings', 'theme_settings', 'footer_config', 'pages', 'page_sections',
    'navigation_menus', 'navigation_items', 'campaigns', 'announcement_messages', 'contact_messages', 'newsletter_subscribers', 'notifications'];
  mixed text[] := array['profiles', 'user_addresses', 'user_preferences', 'product_categories', 'products', 'product_images', 'product_colors', 'product_sizes', 'product_badges', 'product_variants',
    'collections', 'collection_products', 'product_reviews', 'wishlist_items', 'restock_requests', 'orders', 'order_items', 'order_status_history', 'payments'];
begin
  foreach t in array admin_only || mixed loop
    execute format('alter table public.%I enable row level security', t);
    -- New tables in this project start with every privilege for the browser roles: take them away first.
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to service_role', t);
    execute format('drop policy if exists "admins read" on public.%I', t);
    execute format('create policy "admins read" on public.%I for select to authenticated using ((select private.is_admin()))', t);
  end loop;
  foreach t in array admin_only loop
    execute format('grant select on public.%I to authenticated', t);
  end loop;
  foreach t in array array['homepage_config', 'promotional_banners', 'content_versions', 'publish_history', 'media_assets'] loop
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated, service_role', t);
  end loop;
end $$;
alter table private.rate_limits enable row level security;
revoke all on sequence public.order_number_seq from anon, authenticated;
grant usage, select on sequence public.order_number_seq to service_role;

-- Customer: own profile. Only name, phone and picture can be changed.
grant select on public.profiles to authenticated;
grant update (full_name, phone, avatar_url) on public.profiles to authenticated;
drop policy if exists "own profile: read" on public.profiles;
create policy "own profile: read" on public.profiles for select to authenticated using (id = (select auth.uid()));
drop policy if exists "own profile: update" on public.profiles;
create policy "own profile: update" on public.profiles for update to authenticated
  using (id = (select auth.uid()) and (select private.is_active())) with check (id = (select auth.uid()));

grant select, insert, update, delete on public.user_addresses to authenticated;
drop policy if exists "own addresses: read" on public.user_addresses;
create policy "own addresses: read" on public.user_addresses for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "own addresses: insert" on public.user_addresses;
create policy "own addresses: insert" on public.user_addresses for insert to authenticated with check (user_id = (select auth.uid()) and (select private.is_active()));
drop policy if exists "own addresses: update" on public.user_addresses;
create policy "own addresses: update" on public.user_addresses for update to authenticated
  using (user_id = (select auth.uid()) and (select private.is_active())) with check (user_id = (select auth.uid()));
drop policy if exists "own addresses: delete" on public.user_addresses;
create policy "own addresses: delete" on public.user_addresses for delete to authenticated using (user_id = (select auth.uid()));

grant select, insert, update on public.user_preferences to authenticated;
drop policy if exists "own preferences" on public.user_preferences;
create policy "own preferences" on public.user_preferences for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

grant select, insert, delete on public.wishlist_items, public.restock_requests to authenticated;
drop policy if exists "own wishlist" on public.wishlist_items;
create policy "own wishlist" on public.wishlist_items for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists "own restock requests" on public.restock_requests;
create policy "own restock requests" on public.restock_requests for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Customer: own orders, read only.
grant select on public.orders, public.order_items, public.order_status_history to authenticated;
grant select (id, order_id, provider, amount, refunded_amount, currency, status, method, created_at, captured_at) on public.payments to authenticated;
drop policy if exists "own orders" on public.orders;
create policy "own orders" on public.orders for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "own order items" on public.order_items;
create policy "own order items" on public.order_items for select to authenticated using (order_id in (select id from public.orders where user_id = (select auth.uid())));
drop policy if exists "own order history" on public.order_status_history;
create policy "own order history" on public.order_status_history for select to authenticated using (order_id in (select id from public.orders where user_id = (select auth.uid())));
drop policy if exists "own payments" on public.payments;
create policy "own payments" on public.payments for select to authenticated using (order_id in (select id from public.orders where user_id = (select auth.uid())));

-- Public catalogue. Children follow the visibility of their product.
grant select on public.product_categories, public.products, public.product_images, public.product_colors, public.product_sizes, public.product_badges, public.product_variants, public.collections, public.collection_products to anon, authenticated;
drop policy if exists "public read" on public.product_categories;
create policy "public read" on public.product_categories for select to anon, authenticated using (visible);
drop policy if exists "public read" on public.products;
create policy "public read" on public.products for select to anon, authenticated using (status = 'published' and (publish_at is null or publish_at <= now()));
drop policy if exists "public read" on public.product_sizes;
create policy "public read" on public.product_sizes for select to anon, authenticated using (true);
drop policy if exists "public read" on public.product_images;
create policy "public read" on public.product_images for select to anon, authenticated using (exists (select 1 from public.products p where p.id = product_id));
drop policy if exists "public read" on public.product_colors;
create policy "public read" on public.product_colors for select to anon, authenticated using (exists (select 1 from public.products p where p.id = product_id));
drop policy if exists "public read" on public.product_badges;
create policy "public read" on public.product_badges for select to anon, authenticated using (exists (select 1 from public.products p where p.id = product_id));
drop policy if exists "public read" on public.product_variants;
create policy "public read" on public.product_variants for select to anon, authenticated using (active and exists (select 1 from public.products p where p.id = product_id));
drop policy if exists "public read" on public.collections;
create policy "public read" on public.collections for select to anon, authenticated using (visible);
drop policy if exists "public read" on public.collection_products;
create policy "public read" on public.collection_products for select to anon, authenticated
  using (exists (select 1 from public.collections c where c.slug = collection_slug) and exists (select 1 from public.products p where p.id = product_id));

-- Reviews: anyone reads approved ones (never the reviewer's account id); customers write their own once.
grant select (id, product_id, author_name, rating, title, body, size, verified, status, created_at) on public.product_reviews to anon, authenticated;
grant insert (product_id, user_id, author_name, rating, title, body, size) on public.product_reviews to authenticated;
drop policy if exists "approved reviews" on public.product_reviews;
create policy "approved reviews" on public.product_reviews for select to anon, authenticated using (status = 'approved');
drop policy if exists "own reviews: read" on public.product_reviews;
create policy "own reviews: read" on public.product_reviews for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "own reviews: insert" on public.product_reviews;
create policy "own reviews: insert" on public.product_reviews for insert to authenticated with check (user_id = (select auth.uid()) and (select private.is_active()));

-- Functions: nothing is callable with a browser key except the caller-only role checks used by policies.
revoke execute on all functions in schema private from public, anon, authenticated;
grant execute on all functions in schema private to service_role;
revoke execute on function private.set_user_role(text, text) from service_role;
grant execute on function private.is_admin(), private.is_active() to authenticated;
revoke execute on function public.is_cms_admin() from public, anon;
grant execute on function public.is_cms_admin() to authenticated, service_role;
do $$
declare f regprocedure;
begin
  for f in select p.oid::regprocedure from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname in (
    'bootstrap_admin', 'set_account_status', 'rate_limit_hit', 'quote_order', 'create_order', 'attach_provider_order', 'release_expired_orders', 'cancel_my_order', 'set_order_status',
    'mark_cod_refunded', 'confirm_payment', 'process_payment_event', 'set_inventory', 'cms_publish', 'admin_dashboard', 'admin_customers', 'product_ratings', 'announce_content')
  loop
    execute format('revoke execute on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;

-- Private realtime channels: listen only, and only to your own topics. No policy allows sending.
drop policy if exists "vetrillai: store updates" on realtime.messages;
create policy "vetrillai: store updates" on realtime.messages for select to anon, authenticated using ((select realtime.topic()) = 'store');
drop policy if exists "vetrillai: own updates" on realtime.messages;
create policy "vetrillai: own updates" on realtime.messages for select to authenticated using ((select realtime.topic()) = 'user:' || (select auth.uid()));
drop policy if exists "vetrillai: admin updates" on realtime.messages;
create policy "vetrillai: admin updates" on realtime.messages for select to authenticated using ((select realtime.topic()) = 'admin' and (select private.is_admin()));

-- Carry the existing CMS audit trail over once.
insert into public.audit_logs (actor, action, detail, created_at)
select actor, action, detail, at from public.cms_audit where not exists (select 1 from public.audit_logs);

-- Return unpaid stock every 5 minutes where pg_cron is available. Checkout also does it on demand.
do $$
begin
  create extension if not exists pg_cron;
  perform cron.schedule('vetrillai-release-expired-orders', '*/5 * * * *', 'select public.release_expired_orders()');
exception when others then
  raise notice 'pg_cron not available (%). Expired orders are released at the next checkout.', sqlerrm;
end $$;

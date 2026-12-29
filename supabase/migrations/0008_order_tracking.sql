-- Courier tracking, cancellation reasons, cash collection, payment attempts, refunds, stock history
-- and messages for customers inside the shop.
-- Additive: no row is deleted and no column removed. Can be run again safely, after 0002.

/* ------------------------------------------------------------------ */
/* Tables                                                              */
/* ------------------------------------------------------------------ */

alter table public.orders
  -- Why it was cancelled, in words. cancel_reason stays the machine-readable cause (expired, customer, store).
  add column if not exists cancel_note text not null default '',
  add column if not exists courier text not null default '',
  add column if not exists tracking_number text not null default '',
  add column if not exists tracking_url text not null default '';
alter table public.orders drop constraint if exists orders_tracking_url_check;
alter table public.orders add constraint orders_tracking_url_check check (tracking_url = '' or tracking_url ~ '^https://[^[:space:]]+$');

-- True while the order's pieces are out of the stock count: they can be taken once and put back once.
do $$
begin
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'orders' and column_name = 'stock_held') then
    alter table public.orders add column stock_held boolean not null default true;
    update public.orders set stock_held = false where status in ('cancelled', 'returned');
    alter table public.orders alter column stock_held set default false;
  end if;
end $$;

-- Every change of a stock number, written by a trigger so that none can be missed.
create table if not exists public.stock_movements (
  id bigint generated always as identity primary key,
  inventory_id text not null,
  product_id text not null references public.products(id) on delete cascade,
  -- As it was called then: sizes can be renamed or removed later.
  option text not null default '',
  previous integer not null check (previous >= 0),
  quantity integer not null check (quantity >= 0),
  change integer generated always as (quantity - previous) stored,
  kind text not null check (kind in ('opening', 'sale', 'cancelled', 'expired', 'returned', 'late_payment', 'adjusted', 'other')),
  order_id uuid references public.orders(id) on delete set null,
  actor_id uuid,
  actor text not null default 'System',
  created_at timestamptz not null default now()
);
create index if not exists stock_movements_product_idx on public.stock_movements (product_id, id desc);
create index if not exists stock_movements_inventory_idx on public.stock_movements (inventory_id);
create index if not exists stock_movements_order_idx on public.stock_movements (order_id) where order_id is not null;

-- One row per try to pay: the window was opened, closed, the bank said no, or the money came in.
create table if not exists public.payment_attempts (
  id bigint generated always as identity primary key,
  order_id uuid not null references public.orders(id) on delete cascade,
  provider text not null check (provider in ('razorpay', 'cod')),
  provider_payment_id text unique,
  amount numeric(12, 2) not null check (amount >= 0),
  currency text not null default 'INR',
  status text not null check (status in ('started', 'cancelled', 'failed', 'paid', 'duplicate', 'mismatch')),
  method text not null default '',
  reason text not null default '',
  actor_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists payment_attempts_order_idx on public.payment_attempts (order_id, id);

create table if not exists public.refunds (
  id bigint generated always as identity primary key,
  order_id uuid not null references public.orders(id) on delete cascade,
  provider text not null check (provider in ('razorpay', 'cod')),
  -- The payment that is given back, and Razorpay's own number for the refund.
  provider_payment_id text,
  provider_refund_id text unique,
  amount numeric(12, 2) not null check (amount > 0),
  currency text not null default 'INR',
  status text not null check (status in ('pending', 'processed', 'failed')),
  reason text not null default '',
  actor_id uuid,
  created_at timestamptz not null default now(),
  processed_at timestamptz,
  updated_at timestamptz not null default now()
);
create index if not exists refunds_order_idx on public.refunds (order_id, id);

-- Messages in the customer's account. The words are in the website; this says what happened and when.
create table if not exists public.customer_notifications (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  order_id uuid not null references public.orders(id) on delete cascade,
  kind text not null check (kind in ('placed', 'confirmed', 'processing', 'dispatched', 'delivered', 'cancelled', 'returned', 'payment_received', 'payment_failed', 'refund_started', 'refund_completed')),
  -- Tells two refunds of one order apart.
  ref text not null default '',
  created_at timestamptz not null default now(),
  read_at timestamptz,
  unique (order_id, kind, ref)
);
create index if not exists customer_notifications_user_idx on public.customer_notifications (user_id, created_at desc);
create index if not exists customer_notifications_unread_idx on public.customer_notifications (user_id) where read_at is null;

/* ------------------------------------------------------------------ */
/* Stock history                                                       */
/* ------------------------------------------------------------------ */

-- Tells the trigger below why the stock changes. Lasts until it is called again or the transaction ends.
create or replace function private.stock_context(p_kind text, p_order uuid default null, p_actor uuid default null) returns void
language sql set search_path = '' as $$
  select set_config('vetrillai.stock_kind', coalesce(p_kind, ''), true), set_config('vetrillai.stock_order', coalesce(p_order::text, ''), true), set_config('vetrillai.stock_actor', coalesce(p_actor::text, ''), true);
$$;

create or replace function private.on_stock_movement() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_kind text := nullif(current_setting('vetrillai.stock_kind', true), '');
  v_order uuid := nullif(current_setting('vetrillai.stock_order', true), '')::uuid;
  v_actor uuid := nullif(current_setting('vetrillai.stock_actor', true), '')::uuid;
  v_previous integer := 0;
  v_option text;
  v_name text;
begin
  if tg_op = 'UPDATE' then v_previous := old.quantity; end if;
  if new.quantity = v_previous then return null; end if;
  if v_order is not null then
    select string_agg(distinct i.size || case when i.color = 'Default' then '' else ' / ' || i.color end, ', ') into v_option
    from public.order_items i where i.order_id = v_order and i.inventory_id = new.id;
  elsif new.id = new.product_id then
    v_option := 'All sizes';
  else
    select string_agg(distinct v.size || case when v.color = 'Default' then '' else ' / ' || v.color end, ', ') into v_option from public.product_variants v where v.inventory_id = new.id;
  end if;
  select case when role = 'user' then 'Customer' else email end into v_name from public.profiles where id = v_actor;
  insert into public.stock_movements (inventory_id, product_id, option, previous, quantity, kind, order_id, actor_id, actor)
  values (new.id, new.product_id, coalesce(v_option, ''), v_previous, new.quantity, coalesce(v_kind, case when tg_op = 'INSERT' then 'opening' else 'other' end), v_order, v_actor, coalesce(v_name, 'System'));
  return null;
end $$;
create or replace trigger inventory_history after insert or update of quantity on public.product_inventory
  for each row execute function private.on_stock_movement();

-- The history starts with what is there today.
insert into public.stock_movements (inventory_id, product_id, option, previous, quantity, kind)
select i.id, i.product_id,
  case when i.id = i.product_id then 'All sizes' else coalesce((select string_agg(distinct v.size || case when v.color = 'Default' then '' else ' / ' || v.color end, ', ') from public.product_variants v where v.inventory_id = i.id), '') end,
  0, i.quantity, 'opening'
from public.product_inventory i where i.quantity > 0 and not exists (select 1 from public.stock_movements m where m.inventory_id = i.id);

-- Takes an order's pieces out of the stock (-1) or puts them back (+1), each at most once.
-- False: that was done before, or there aren't enough pieces. The caller must hold the order row lock.
create or replace function private.move_stock(p_order uuid, p_direction integer, p_kind text, p_actor uuid default null) returns boolean
language plpgsql set search_path = '' as $$
begin
  if (select stock_held from public.orders where id = p_order) = (p_direction < 0) then return false; end if;
  perform 1 from public.product_inventory where id in (select inventory_id from public.order_items where order_id = p_order) order by id for update;
  if p_direction < 0 and exists (
    select 1 from (select inventory_id, sum(quantity) as quantity from public.order_items where order_id = p_order group by 1) s
    left join public.product_inventory i on i.id = s.inventory_id where coalesce(i.quantity, 0) < s.quantity) then return false; end if;
  perform private.stock_context(p_kind, p_order, p_actor);
  update public.product_inventory i set quantity = i.quantity + sign(p_direction)::integer * s.quantity
  from (select inventory_id, sum(quantity)::integer as quantity from public.order_items where order_id = p_order group by 1) s where i.id = s.inventory_id;
  perform private.stock_context(null);
  update public.orders set stock_held = p_direction < 0 where id = p_order;
  return true;
end $$;

create or replace function public.set_inventory(p_id text, p_quantity integer, p_expected integer, p_actor uuid, p_actor_label text) returns integer
language plpgsql set search_path = '' as $$
declare v integer;
begin
  select quantity into v from public.product_inventory where id = p_id for update;
  if v is null then return null; end if;
  if v <> p_expected then return v; end if;
  perform private.stock_context('adjusted', null, p_actor);
  update public.product_inventory set quantity = p_quantity where id = p_id;
  perform private.stock_context(null);
  insert into public.audit_logs (actor_id, actor, action, resource_type, resource_id, detail)
  values (p_actor, p_actor_label, 'inventory.update', 'inventory', p_id, v || ' → ' || p_quantity);
  return p_quantity;
end $$;

-- As in 0002, plus who published in the history of new stock rows.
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
  perform private.stock_context('opening', null, p_actor_id);
  perform private.project_content(d.content, p_actor_id, p_actor);
  perform private.stock_context(null);
  perform private.emit('admin', 'published', jsonb_build_object('revision', d.revision));
  return query select v_id, now(), d.revision;
end $$;

/* ------------------------------------------------------------------ */
/* Orders                                                              */
/* ------------------------------------------------------------------ */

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

  -- price_basket has locked these rows and counted them, so this can only fail if something is badly wrong.
  if not private.move_stock(o.id, -1, 'sale', p_user) then raise exception 'stock for order % could not be taken', o.number; end if;

  if v_coupon is not null then
    insert into public.coupon_redemptions (order_id, coupon_code, user_id, amount) values (o.id, v_coupon, p_user, o.discount);
  end if;
  insert into public.payments (order_id, provider, amount, currency) values (o.id, p_payment, o.total, o.currency);
  insert into public.order_status_history (order_id, status, note, actor_id)
  values (o.id, 'pending', case when p_payment = 'cod' then 'We will confirm your order shortly.' else 'Waiting for your payment.' end, p_user);

  return jsonb_build_object('ok', true, 'repeated', false, 'id', o.id, 'number', o.number, 'total', o.total, 'status', o.status, 'payment', o.payment_method);
end $$;

create or replace function private.cancel_order(o public.orders, p_note text, p_reason text, p_actor uuid) returns void
language plpgsql set search_path = '' as $$
begin
  perform private.move_stock(o.id, 1, case when p_reason = 'expired' then 'expired' else 'cancelled' end, p_actor);
  update public.coupon_redemptions set status = 'released' where order_id = o.id;
  update public.payment_attempts set status = 'cancelled', reason = 'The order was cancelled first.', updated_at = now() where order_id = o.id and status = 'started';
  update public.orders set status = 'cancelled', cancel_reason = p_reason, cancel_note = p_note, expires_at = null,
    payment_status = case when o.payment_status = 'paid' then 'refund_due' else 'void' end where id = o.id;
  insert into public.order_status_history (order_id, status, note, actor_id) values (o.id, 'cancelled', p_note, p_actor);
end $$;
drop function if exists private.restock_order(uuid);

drop function if exists public.cancel_my_order(uuid, uuid);
create or replace function public.cancel_my_order(p_user uuid, p_order uuid, p_note text default '') returns boolean
language plpgsql set search_path = '' as $$
declare o public.orders;
begin
  select * into o from public.orders where id = p_order and user_id = p_user for update;
  if not found or o.status <> 'pending' then return false; end if;
  perform private.cancel_order(o, coalesce(nullif(btrim(p_note), ''), 'Cancelled by the customer.'), 'customer', p_user);
  return true;
end $$;

-- Cash was handed over. Never happens by itself: a person who may do this says so.
create or replace function private.collect_cash(o public.orders, p_actor uuid, p_actor_label text) returns void
language plpgsql set search_path = '' as $$
begin
  update public.orders set payment_status = 'paid' where id = o.id;
  update public.payments set status = 'captured', verified = true, method = 'cash', captured_at = now() where order_id = o.id;
  insert into public.payment_attempts (order_id, provider, amount, currency, status, method, actor_id) values (o.id, 'cod', o.total, o.currency, 'paid', 'cash', p_actor);
  insert into public.audit_logs (actor_id, actor, action, resource_type, resource_id, detail) values (p_actor, p_actor_label, 'order.cash_collected', 'order', o.id::text, o.number || ': ' || o.total);
end $$;

create or replace function public.mark_cod_paid(p_order uuid, p_actor uuid, p_actor_label text) returns boolean
language plpgsql set search_path = '' as $$
declare o public.orders;
begin
  select * into o from public.orders where id = p_order for update;
  if not found or o.payment_method <> 'cod' or o.payment_status <> 'pending' or o.status not in ('confirmed', 'processing', 'shipped', 'delivered') then return false; end if;
  perform private.collect_cash(o, p_actor, p_actor_label);
  return true;
end $$;

create or replace function private.save_tracking(p_order uuid, p_tracking jsonb) returns void
language sql set search_path = '' as $$
  update public.orders set courier = coalesce(p_tracking ->> 'courier', ''), tracking_number = coalesce(p_tracking ->> 'number', ''), tracking_url = coalesce(p_tracking ->> 'url', '') where id = p_order;
$$;

-- From the moment it is packed, and still after dispatch: a typing mistake can be put right.
create or replace function public.set_order_tracking(p_order uuid, p_tracking jsonb, p_actor uuid, p_actor_label text) returns text
language plpgsql set search_path = '' as $$
declare o public.orders;
begin
  select * into o from public.orders where id = p_order for update;
  if not found then return 'not_found'; end if;
  if o.status not in ('processing', 'shipped', 'delivered') then return 'not_allowed'; end if;
  perform private.save_tracking(o.id, p_tracking);
  insert into public.audit_logs (actor_id, actor, action, resource_type, resource_id, detail)
  values (p_actor, p_actor_label, 'order.tracking', 'order', o.id::text, o.number || ': ' || concat_ws(' ', nullif(p_tracking ->> 'courier', ''), nullif(p_tracking ->> 'number', '')));
  return 'ok';
end $$;

-- Allowed moves for staff. An unpaid online order can't be confirmed by hand: only a verified payment does that.
drop function if exists public.set_order_status(uuid, text, text, text, boolean, uuid, text);
create or replace function public.set_order_status(p_order uuid, p_from text, p_to text, p_note text, p_restock boolean, p_actor uuid, p_actor_label text, p_cash boolean default false, p_tracking jsonb default null) returns text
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
  if p_to = 'cancelled' and btrim(coalesce(p_note, '')) = '' then return 'reason_required'; end if;

  if p_to = 'cancelled' then
    perform private.cancel_order(o, btrim(p_note), 'store', p_actor);
  else
    if p_to = 'returned' and p_restock then perform private.move_stock(o.id, 1, 'returned', p_actor); end if;
    if p_to = 'shipped' and p_tracking is not null then perform private.save_tracking(o.id, p_tracking); end if;
    update public.orders set status = p_to,
      payment_status = case
        when p_to = 'returned' and o.payment_status = 'paid' then 'refund_due'
        when p_to = 'returned' and o.payment_status = 'pending' then 'void'
        else o.payment_status end
    where id = o.id;
    if p_to = 'confirmed' then update public.coupon_redemptions set status = 'redeemed' where order_id = o.id; end if;
    insert into public.order_status_history (order_id, status, note, actor_id) values (o.id, p_to, coalesce(p_note, ''), p_actor);
    if p_to = 'delivered' and p_cash and o.payment_method = 'cod' and o.payment_status = 'pending' then perform private.collect_cash(o, p_actor, p_actor_label); end if;
  end if;
  insert into public.audit_logs (actor_id, actor, action, resource_type, resource_id, detail)
  values (p_actor, p_actor_label, 'order.status', 'order', o.id::text, o.number || ': ' || o.status || ' → ' || p_to);
  return 'ok';
end $$;

/* ------------------------------------------------------------------ */
/* Payment attempts                                                    */
/* ------------------------------------------------------------------ */

-- The payment window was opened. Opening it again while it is still open isn't a second try.
create or replace function public.start_payment_attempt(p_order uuid) returns void
language plpgsql set search_path = '' as $$
declare o public.orders;
begin
  select * into o from public.orders where id = p_order and status = 'pending' and payment_method = 'razorpay' for update;
  if not found then return; end if;
  update public.payment_attempts set updated_at = now() where order_id = o.id and status = 'started';
  if not found then insert into public.payment_attempts (order_id, provider, amount, currency, status) values (o.id, 'razorpay', o.total, o.currency, 'started'); end if;
end $$;

-- The customer closed the window. The order stays open, so they can try again until the hold ends.
create or replace function public.close_payment_attempt(p_user uuid, p_order uuid) returns void
language sql set search_path = '' as $$
  update public.payment_attempts set status = 'cancelled', reason = 'The payment window was closed.', updated_at = now()
  where order_id = p_order and status = 'started' and exists (select 1 from public.orders where id = p_order and user_id = p_user);
$$;

-- What came of a try: Razorpay's payment id identifies it, however often it is reported.
create or replace function private.record_attempt(o public.orders, p_payment_id text, p_status text, p_amount numeric, p_currency text, p_method text, p_reason text) returns void
language plpgsql set search_path = '' as $$
declare v bigint;
begin
  select id into v from public.payment_attempts where provider_payment_id = p_payment_id;
  if v is null then select id into v from public.payment_attempts where order_id = o.id and status = 'started' order by id desc limit 1; end if;
  if v is null then
    insert into public.payment_attempts (order_id, provider, provider_payment_id, amount, currency, status, method, reason)
    values (o.id, 'razorpay', p_payment_id, p_amount, p_currency, p_status, left(coalesce(p_method, ''), 40), left(coalesce(p_reason, ''), 200));
  else
    update public.payment_attempts set provider_payment_id = p_payment_id, amount = p_amount, currency = p_currency, status = p_status, method = left(coalesce(p_method, ''), 40), updated_at = now(),
      -- The same failure can be reported again without its reason.
      reason = left(case when p_status = 'failed' and status = 'failed' then coalesce(nullif(p_reason, ''), reason) else coalesce(p_reason, '') end, 200)
    where id = v and not (status in ('paid', 'duplicate') and p_status = 'failed');
  end if;
end $$;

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
      if not exists (select 1 from public.payment_attempts where provider_payment_id = p_provider_payment_id and status = 'duplicate') then
        perform private.record_attempt(o, p_provider_payment_id, 'duplicate', p_amount, p_currency, p_method, 'This order was already paid.');
        insert into public.audit_logs (action, resource_type, resource_id, detail) values ('payment.duplicate', 'order', o.id::text, o.number || ' was paid twice: ' || p_provider_payment_id);
      end if;
      return 'duplicate_payment';
    end if;
    return 'already_confirmed';
  end if;
  if p_amount <> pay.amount or p_currency <> pay.currency then
    perform private.record_attempt(o, p_provider_payment_id, 'mismatch', p_amount, p_currency, p_method, 'The amount differs from the order.');
    insert into public.audit_logs (action, resource_type, resource_id, detail) values ('payment.amount_mismatch', 'order', o.id::text, o.number);
    return 'amount_mismatch';
  end if;

  perform private.record_attempt(o, p_provider_payment_id, 'paid', p_amount, p_currency, p_method, '');
  update public.payments set provider_payment_id = p_provider_payment_id, status = 'captured', verified = true, method = left(coalesce(p_method, ''), 40), failure_reason = '', captured_at = now() where id = pay.id;

  -- Second case: the money arrived after the hold on the stock had ended. Take the pieces again if they're still there.
  if o.status = 'pending' or (o.status = 'cancelled' and o.cancel_reason = 'expired' and private.move_stock(o.id, -1, 'late_payment')) then
    update public.orders set status = 'confirmed', payment_status = 'paid', expires_at = null, cancel_reason = '', cancel_note = '' where id = o.id;
    update public.coupon_redemptions set status = 'redeemed' where order_id = o.id;
    insert into public.order_status_history (order_id, status, note) values (o.id, 'confirmed', 'Payment received. Your order is confirmed.');
    return 'confirmed';
  end if;

  update public.orders set payment_status = 'refund_due' where id = o.id;
  insert into public.order_status_history (order_id, status, note) values (o.id, o.status, 'Payment arrived after the order was cancelled. A refund is due.');
  insert into public.audit_logs (action, resource_type, resource_id, detail) values ('payment.refund_due', 'order', o.id::text, o.number);
  return 'refund_due';
end $$;

/* ------------------------------------------------------------------ */
/* Refunds                                                             */
/* ------------------------------------------------------------------ */

-- What Razorpay says about a refund, from its answer to us or from a webhook, in any order and as often as it likes.
-- The order counts as refunded only once Razorpay calls it processed.
create or replace function public.record_refund(p_provider_payment_id text, p_provider_refund_id text, p_amount numeric, p_status text, p_reason text default '', p_actor uuid default null, p_actor_label text default '') returns text
language plpgsql set search_path = '' as $$
declare
  o public.orders;
  r public.refunds;
  -- False: a second payment of the same order is given back. That doesn't change the order.
  v_main boolean := true;
  v_done numeric;
begin
  if p_status not in ('pending', 'processed', 'failed') or p_amount <= 0 or coalesce(p_provider_refund_id, '') = '' then return 'ignored'; end if;
  select ord.* into o from public.orders ord join public.payments p on p.order_id = ord.id where p.provider_payment_id = p_provider_payment_id for update of ord;
  if not found then
    v_main := false;
    select ord.* into o from public.orders ord join public.payment_attempts a on a.order_id = ord.id where a.provider_payment_id = p_provider_payment_id and a.status in ('duplicate', 'mismatch') for update of ord;
    if not found then return 'unknown_payment'; end if;
  end if;

  select * into r from public.refunds where provider_refund_id = p_provider_refund_id;
  if found then
    -- "Created" may arrive after "processed", and processed is final.
    if r.status = p_status or r.status = 'processed' or p_status = 'pending' then return 'repeated'; end if;
    update public.refunds set status = p_status, reason = left(coalesce(nullif(p_reason, ''), reason), 200), processed_at = case when p_status = 'processed' then now() end, updated_at = now() where id = r.id;
  else
    insert into public.refunds (order_id, provider, provider_payment_id, provider_refund_id, amount, currency, status, reason, actor_id, processed_at)
    values (o.id, 'razorpay', p_provider_payment_id, p_provider_refund_id, p_amount, o.currency, p_status, left(coalesce(p_reason, ''), 200), p_actor, case when p_status = 'processed' then now() end);
  end if;
  insert into public.audit_logs (actor_id, actor, action, resource_type, resource_id, detail)
  values (p_actor, coalesce(p_actor_label, ''), 'order.refund', 'order', o.id::text, o.number || ': ' || p_provider_refund_id || ' ' || p_status);

  if v_main then
    select coalesce(sum(amount), 0) into v_done from public.refunds where order_id = o.id and status = 'processed' and provider_payment_id is not distinct from p_provider_payment_id;
    update public.payments set refunded_amount = least(amount, v_done), status = case when v_done >= amount then 'refunded' else status end where order_id = o.id;
    if v_done >= o.total then
      update public.orders set payment_status = 'refunded' where id = o.id;
    elsif o.payment_status = 'paid' and p_status = 'pending' and p_amount >= o.total then
      -- Started in Razorpay's own dashboard.
      update public.orders set payment_status = 'refund_due' where id = o.id;
    end if;
  end if;
  return case p_status when 'pending' then 'refund_started' when 'processed' then 'refunded' else 'refund_failed' end;
end $$;

-- Cash refunds are paid by hand, so staff record them.
create or replace function public.mark_cod_refunded(p_order uuid, p_actor uuid, p_actor_label text) returns boolean
language plpgsql set search_path = '' as $$
declare o public.orders;
begin
  select * into o from public.orders where id = p_order for update;
  if not found or o.payment_method <> 'cod' or o.payment_status <> 'refund_due' then return false; end if;
  update public.orders set payment_status = 'refunded' where id = o.id;
  update public.payments set status = 'refunded', refunded_amount = amount where order_id = o.id;
  if o.total > 0 then
    insert into public.refunds (order_id, provider, amount, currency, status, actor_id, processed_at) values (o.id, 'cod', o.total, o.currency, 'processed', p_actor, now());
  end if;
  insert into public.audit_logs (actor_id, actor, action, resource_type, resource_id, detail) values (p_actor, p_actor_label, 'order.refund', 'order', o.id::text, o.number);
  return true;
end $$;

-- Refunds from before this table existed.
insert into public.refunds (order_id, provider, provider_payment_id, amount, currency, status, created_at, processed_at)
select p.order_id, p.provider, p.provider_payment_id, p.refunded_amount, p.currency, 'processed', p.updated_at, p.updated_at
from public.payments p where p.refunded_amount > 0 and not exists (select 1 from public.refunds r where r.order_id = p.order_id);

-- One webhook delivery = one transaction. A repeated event id is ignored.
drop function if exists public.process_payment_event(text, text, text, text, numeric, text, text, text);
create or replace function public.process_payment_event(p_event_id text, p_type text, p_provider_order_id text, p_provider_payment_id text, p_amount numeric, p_currency text, p_method text, p_reason text, p_refund_id text default '') returns text
language plpgsql set search_path = '' as $$
declare
  v_event bigint;
  v_outcome text := 'ignored';
  o public.orders;
begin
  insert into public.payment_events (event_id, event_type, provider_order_id, provider_payment_id, amount)
  values (p_event_id, p_type, coalesce(p_provider_order_id, ''), coalesce(p_provider_payment_id, ''), p_amount)
  on conflict (provider, event_id) do nothing returning id into v_event;
  if v_event is null then return 'duplicate_event'; end if;

  if p_type in ('payment.captured', 'order.paid') then
    v_outcome := public.confirm_payment(p_provider_order_id, p_provider_payment_id, p_amount, p_currency, p_method);
  elsif p_type = 'payment.failed' then
    select ord.* into o from public.orders ord join public.payments p on p.order_id = ord.id where p.provider_order_id = p_provider_order_id for update of ord;
    if found then
      perform private.record_attempt(o, p_provider_payment_id, 'failed', p_amount, p_currency, p_method, p_reason);
      update public.payments set status = 'failed', failure_reason = left(coalesce(nullif(p_reason, ''), failure_reason, ''), 200) where order_id = o.id and status in ('created', 'failed');
      if found then
        -- The order stays open so the customer can try again until the hold ends.
        update public.orders set payment_status = 'failed' where id = o.id and status = 'pending';
        -- A late report about an order that was cancelled meanwhile: nobody should be asked to try again.
        if found then v_outcome := 'failed'; end if;
      end if;
    end if;
  elsif p_type in ('refund.created', 'refund.processed', 'refund.failed') then
    v_outcome := public.record_refund(p_provider_payment_id, coalesce(nullif(p_refund_id, ''), regexp_replace(p_event_id, '^refund:', '')), p_amount,
      case p_type when 'refund.created' then 'pending' when 'refund.processed' then 'processed' else 'failed' end, p_reason);
  end if;

  update public.payment_events set outcome = v_outcome where id = v_event;
  return v_outcome;
end $$;

/* ------------------------------------------------------------------ */
/* Messages for customers, written in the same transaction as the change */
/* ------------------------------------------------------------------ */

create or replace function private.tell_customer(p_order uuid, p_kind text, p_ref text default '') returns void
language sql security definer set search_path = '' as $$
  insert into public.customer_notifications (user_id, order_id, kind, ref)
  select user_id, id, p_kind, p_ref from public.orders where id = p_order and user_id is not null
  -- The same thing can truly happen again (an expired order that is paid after all, then cancelled).
  on conflict (order_id, kind, ref) do update set created_at = now(), read_at = null;
$$;

create or replace function private.on_order_news() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' or new.status <> old.status then
    perform private.tell_customer(new.id, case new.status when 'pending' then 'placed' when 'shipped' then 'dispatched' else new.status end);
  end if;
  if tg_op = 'UPDATE' and new.payment_status <> old.payment_status and new.payment_status in ('paid', 'failed') then
    perform private.tell_customer(new.id, case new.payment_status when 'paid' then 'payment_received' else 'payment_failed' end);
  end if;
  return null;
end $$;
create or replace trigger orders_news after insert or update of status, payment_status on public.orders
  for each row execute function private.on_order_news();

create or replace function private.on_refund_news() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_user uuid; v_number text; v_status text;
begin
  if tg_op = 'UPDATE' and new.status = old.status then return null; end if;
  -- A failed refund is for the team to sort out, not for the customer to worry about.
  if new.status <> 'failed' then perform private.tell_customer(new.order_id, case new.status when 'processed' then 'refund_completed' else 'refund_started' end, new.id::text); end if;
  select user_id, number, status into v_user, v_number, v_status from public.orders where id = new.order_id;
  perform private.emit('admin', 'order', jsonb_build_object('id', new.order_id, 'number', v_number, 'status', v_status, 'created', false, 'what', 'refund'));
  if v_user is not null then perform private.emit('user:' || v_user, 'order', jsonb_build_object('id', new.order_id, 'number', v_number, 'status', v_status, 'what', 'refund')); end if;
  return null;
end $$;
create or replace trigger refunds_news after insert or update of status on public.refunds
  for each row execute function private.on_refund_news();

-- As in 0002, plus tracking details, and what kind of change it was.
create or replace function private.on_order_change() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_what text := 'status';
begin
  if tg_op = 'UPDATE' and new.status = old.status then
    v_what := case
      when new.payment_status <> old.payment_status then 'payment'
      when (new.courier, new.tracking_number, new.tracking_url) is distinct from (old.courier, old.tracking_number, old.tracking_url) then 'tracking' end;
    if v_what is null then return null; end if;
  end if;
  perform private.emit('admin', 'order', jsonb_build_object('id', new.id, 'number', new.number, 'status', new.status, 'created', tg_op = 'INSERT', 'what', v_what));
  if new.user_id is not null then
    perform private.emit('user:' || new.user_id, 'order', jsonb_build_object('id', new.id, 'number', new.number, 'status', new.status, 'what', v_what));
  end if;
  return null;
end $$;
create or replace trigger orders_notify after insert or update of status, payment_status, courier, tracking_number, tracking_url on public.orders
  for each row execute function private.on_order_change();

/* ------------------------------------------------------------------ */
/* Admin reporting                                                     */
/* ------------------------------------------------------------------ */

create or replace function public.admin_order_stats() returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'total', count(*),
    'pending', count(*) filter (where status = 'pending'),
    'confirmed', count(*) filter (where status = 'confirmed'),
    'processing', count(*) filter (where status = 'processing'),
    'shipped', count(*) filter (where status = 'shipped'),
    'delivered', count(*) filter (where status = 'delivered'),
    'cancelled', count(*) filter (where status = 'cancelled'),
    'returned', count(*) filter (where status = 'returned'),
    'unpaid', count(*) filter (where payment_status in ('pending', 'failed')),
    'paid', count(*) filter (where payment_status = 'paid'),
    'refundsDue', count(*) filter (where payment_status = 'refund_due'),
    'cod', count(*) filter (where payment_method = 'cod'),
    'razorpay', count(*) filter (where payment_method = 'razorpay'))
  from public.orders;
$$;

/* ------------------------------------------------------------------ */
/* Row Level Security and grants                                       */
/* ------------------------------------------------------------------ */

do $$
declare t text; f regprocedure;
begin
  foreach t in array array['stock_movements', 'payment_attempts', 'refunds', 'customer_notifications'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to service_role', t);
    execute format('drop policy if exists "admins read" on public.%I', t);
    execute format('create policy "admins read" on public.%I for select to authenticated using ((select private.is_admin()))', t);
  end loop;
  foreach t in array array['payment_attempts', 'refunds'] loop
    execute format('drop policy if exists "own orders" on public.%I', t);
    execute format('create policy "own orders" on public.%I for select to authenticated using (order_id in (select id from public.orders where user_id = (select auth.uid())))', t);
  end loop;
  revoke execute on all functions in schema private from public, anon, authenticated;
  grant execute on all functions in schema private to service_role;
  revoke execute on function private.set_user_role(text, text) from service_role;
  grant execute on function private.is_admin(), private.is_active() to authenticated;
  for f in select p.oid::regprocedure from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname in (
    'cancel_my_order', 'set_order_status', 'set_order_tracking', 'mark_cod_paid', 'process_payment_event', 'record_refund', 'start_payment_attempt', 'close_payment_attempt', 'admin_order_stats')
  loop
    execute format('revoke execute on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;

grant select on public.stock_movements to authenticated;
-- Customers read their own, without the ids of staff.
grant select (id, order_id, provider, amount, currency, status, method, reason, created_at, updated_at) on public.payment_attempts to authenticated;
grant select (id, order_id, provider, provider_refund_id, amount, currency, status, created_at, processed_at) on public.refunds to authenticated;
revoke select on public.order_status_history from authenticated;
grant select (id, order_id, status, note, created_at) on public.order_status_history to authenticated;
grant select on public.customer_notifications to authenticated;
drop policy if exists "own notifications" on public.customer_notifications;
create policy "own notifications" on public.customer_notifications for select to authenticated using (user_id = (select auth.uid()));

notify pgrst, 'reload schema';

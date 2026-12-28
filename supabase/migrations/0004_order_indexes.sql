-- Indexes for the admin's order list. Additive: no data is changed.
-- Measured with 40,000 orders on a local database:
--   search in number, name, email and phone: 185 ms -> 1 ms (it read every order)
--   filter by payment status:                0.8 ms -> 0.2 ms (rare states read far more)
-- Cost: each new or changed order updates two more indexes. Orders are written seldom and read often.

create extension if not exists pg_trgm with schema extensions;

create index if not exists orders_search_idx on public.orders
  using gin (number extensions.gin_trgm_ops, customer_name extensions.gin_trgm_ops, email extensions.gin_trgm_ops, phone extensions.gin_trgm_ops);

create index if not exists orders_payment_status_idx on public.orders (payment_status, created_at desc);

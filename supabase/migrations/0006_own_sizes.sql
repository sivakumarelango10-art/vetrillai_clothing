-- Sizes other than XS to XXL ("32", "3XL", "FREE SIZE"), typed in the product editor or in Inventory.
-- Additive: no product, stock or order is changed. Can be run again safely.

-- A size is added to the list the first time a published product uses it.
create or replace function private.on_new_size() returns trigger
language plpgsql set search_path = '' as $$
begin
  insert into public.product_sizes (code, position) values (new.size, 100) on conflict (code) do nothing;
  return new;
end $$;
create or replace trigger product_variants_size before insert or update of size on public.product_variants
  for each row execute function private.on_new_size();

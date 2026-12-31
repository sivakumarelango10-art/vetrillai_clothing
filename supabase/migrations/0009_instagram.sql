-- Instagram follower count. Additive: no existing table is changed or removed, and it can be run again safely.
-- The store works without it and then shows the starting count.

create table if not exists public.instagram_sync (
  -- One row for the one store.
  id boolean primary key default true check (id),
  -- The starting count until Instagram has answered once (synced_at is empty until then).
  follower_count integer not null default 16400 check (follower_count >= 0),
  synced_at timestamptz,
  status text not null default 'never' check (status in ('never', 'ok', 'failed')),
  error_code text not null default '' check (char_length(error_code) <= 40),
  error text not null default '' check (char_length(error) <= 300),
  attempted_at timestamptz,
  running_since timestamptz,
  -- Set after Instagram said there were too many requests.
  not_before timestamptz,
  -- The renewed access token, encrypted by the server. token_source tells which INSTAGRAM_ACCESS_TOKEN it came from.
  token_cipher text not null default '',
  token_source text not null default '',
  token_expires_at timestamptz
);
comment on table public.instagram_sync is 'Follower count and sync state. Server only: browsers have no access, not even administrators.';
insert into public.instagram_sync (id) values (true) on conflict (id) do nothing;

alter table public.instagram_sync enable row level security;
revoke all on public.instagram_sync from public, anon, authenticated;
grant select, insert, update on public.instagram_sync to service_role;

-- Lets one sync start at a time. A sync that never finished stops blocking after two minutes.
create or replace function public.claim_instagram_sync(p_gap integer) returns text
language plpgsql security invoker set search_path = '' as $$
declare r public.instagram_sync;
begin
  insert into public.instagram_sync (id) values (true) on conflict (id) do nothing;
  select * into r from public.instagram_sync where id for update;
  if r.running_since > now() - interval '2 minutes' then return 'running'; end if;
  if r.not_before > now() then return 'rate_limited'; end if;
  if r.attempted_at > now() - make_interval(secs => greatest(p_gap, 0)) then return 'too_soon'; end if;
  update public.instagram_sync set running_since = now(), attempted_at = now() where id;
  return 'ok';
end $$;
revoke all on function public.claim_instagram_sync(integer) from public, anon, authenticated;
grant execute on function public.claim_instagram_sync(integer) to service_role;

notify pgrst, 'reload schema';

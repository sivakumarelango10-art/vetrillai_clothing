-- Error log for the admin panel. Additive: no existing table is changed or removed.
-- The application works without it; errors then appear only in the server output.

create table if not exists public.error_log (
  id bigint generated always as identity primary key,
  day date not null default (now() at time zone 'Asia/Kolkata')::date,
  source text not null check (char_length(source) <= 20),
  status smallint not null check (status between 100 and 599),
  code text not null check (char_length(code) <= 60),
  route text not null default '' check (char_length(route) <= 120),
  message text not null default '' check (char_length(message) <= 300),
  -- The reference of the latest time, as shown to the visitor.
  request_id text not null default '' check (char_length(request_id) <= 60),
  hits integer not null default 1,
  first_seen timestamptz not null default now(),
  last_seen timestamptz not null default now(),
  -- The same problem on the same day is one row with a counter.
  constraint error_log_once unique (day, source, status, code, route, message)
);
comment on table public.error_log is 'Cleaned error messages without personal data or secrets. Kept for 30 days. Written by log_error() only.';

-- Newest first in the admin, and the daily clean-up.
create index if not exists error_log_last_seen_idx on public.error_log (last_seen desc);

alter table public.error_log enable row level security;
revoke all on public.error_log from anon, authenticated;
grant select, insert, update, delete on public.error_log to service_role;
drop policy if exists "admins read" on public.error_log;
create policy "admins read" on public.error_log for select to authenticated using ((select private.is_admin()));

create or replace function public.log_error(p_source text, p_status integer, p_code text, p_route text, p_message text, p_request_id text) returns void
language plpgsql security invoker set search_path = '' as $$
declare
  today date := (now() at time zone 'Asia/Kolkata')::date;
  key_source text := left(p_source, 20);
  key_code text := left(p_code, 60);
  key_route text := left(coalesce(p_route, ''), 120);
  key_message text := left(coalesce(p_message, ''), 300);
begin
  update public.error_log set hits = hits + 1, last_seen = now(), request_id = left(coalesce(p_request_id, ''), 60)
    where day = today and source = key_source and status = p_status and code = key_code and route = key_route and message = key_message;
  if found then return; end if;
  -- A flood of different messages must not fill the database.
  if (select count(*) from public.error_log where day = today) >= 1000 then return; end if;
  insert into public.error_log (day, source, status, code, route, message, request_id)
    values (today, key_source, p_status, key_code, key_route, key_message, left(coalesce(p_request_id, ''), 60))
    on conflict on constraint error_log_once do update set hits = public.error_log.hits + 1, last_seen = now(), request_id = excluded.request_id;
  -- A new row is rare, so this is the moment to remove what is older than 30 days.
  delete from public.error_log where last_seen < now() - interval '30 days';
end $$;
revoke all on function public.log_error(text, integer, text, text, text, text) from public, anon, authenticated;
grant execute on function public.log_error(text, integer, text, text, text, text) to service_role;

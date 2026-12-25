-- Vetrillai CMS schema (Supabase / PostgreSQL)
-- Run with: supabase db push   (or paste into the SQL editor)
-- STATUS: applied to the live Supabase project on 2026-12-25. Safe to run again.

-- Admin users: link Supabase Auth users to a CMS role.
create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('owner', 'editor')),
  created_at timestamptz not null default now()
);

create or replace function public.is_cms_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admin_users where user_id = auth.uid());
$$;

revoke execute on function public.is_cms_admin() from public, anon;
grant execute on function public.is_cms_admin() to authenticated, service_role;

-- Draft + published site documents (versioned JSON validated by Zod in the app).
create table if not exists public.cms_documents (
  id text primary key check (id in ('draft', 'published')),
  content jsonb not null,
  revision integer not null default 0,
  updated_at timestamptz not null default now(),
  updated_by text not null default 'system'
);

create table if not exists public.cms_versions (
  id uuid primary key default gen_random_uuid(),
  content jsonb not null,
  revision integer not null,
  note text not null default '',
  published_at timestamptz not null default now(),
  published_by text not null
);
create index if not exists cms_versions_published_at_idx on public.cms_versions (published_at desc);

create table if not exists public.cms_media (
  id uuid primary key,
  url text not null,
  path text not null unique,
  name text not null,
  alt text not null default '',
  category text not null,
  folder text not null default '',
  mime text not null,
  size integer not null,
  width integer not null default 0,
  height integer not null default 0,
  created_at timestamptz not null default now(),
  created_by text not null
);

create table if not exists public.cms_collections (
  name text primary key,
  items jsonb not null default '[]'::jsonb
);

create table if not exists public.cms_audit (
  id uuid primary key default gen_random_uuid(),
  at timestamptz not null default now(),
  actor text not null,
  action text not null,
  detail text not null default ''
);

-- Save draft with optimistic concurrency.
create or replace function public.cms_save_draft(p_content jsonb, p_actor text, p_expected_revision integer)
returns table (revision integer, updated_at timestamptz)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare current_rev integer;
begin
  select d.revision into current_rev from cms_documents d where d.id = 'draft' for update;
  if current_rev is null then
    select d.revision into current_rev from cms_documents d where d.id = 'published';
    current_rev := coalesce(current_rev, 0);
  end if;
  if current_rev <> p_expected_revision then
    raise sqlstate 'PT409' using message = 'revision conflict'; -- PostgREST answers HTTP 409
  end if;
  insert into cms_documents (id, content, revision, updated_at, updated_by)
  values ('draft', p_content, current_rev + 1, now(), p_actor)
  on conflict (id) do update set content = excluded.content, revision = excluded.revision, updated_at = now(), updated_by = excluded.updated_by;
  return query select current_rev + 1, now();
end $$;

-- Publish atomically: copy draft to published and snapshot a version.
create or replace function public.cms_publish(p_actor text, p_note text)
returns table (id uuid, published_at timestamptz, revision integer)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare d cms_documents; v_id uuid := gen_random_uuid();
begin
  select * into d from cms_documents where cms_documents.id = 'draft' for update;
  if not found then
    select * into d from cms_documents where cms_documents.id = 'published';
    if not found then return; end if;
  end if;
  insert into cms_documents (id, content, revision, updated_at, updated_by)
  values ('published', d.content, d.revision, now(), p_actor)
  on conflict (id) do update set content = excluded.content, revision = excluded.revision, updated_at = now(), updated_by = excluded.updated_by;
  insert into cms_versions (id, content, revision, note, published_by) values (v_id, d.content, d.revision, left(coalesce(p_note, ''), 200), p_actor);
  return query select v_id, now(), d.revision;
end $$;

create or replace function public.cms_discard_draft(p_actor text) returns void
language plpgsql security definer set search_path = public as $$
begin
  update cms_documents set content = (select content from cms_documents where id = 'published'),
    revision = revision + 1, updated_at = now(), updated_by = p_actor where id = 'draft';
end $$;

-- These functions bypass RLS, so only the server (service role) may call them.
revoke execute on function public.cms_save_draft(jsonb, text, integer) from public, anon, authenticated;
revoke execute on function public.cms_publish(text, text) from public, anon, authenticated;
revoke execute on function public.cms_discard_draft(text) from public, anon, authenticated;
grant execute on function public.cms_save_draft(jsonb, text, integer) to service_role;
grant execute on function public.cms_publish(text, text) to service_role;
grant execute on function public.cms_discard_draft(text) to service_role;

-- Row Level Security: nothing here is readable with the public (anon) key. The storefront
-- gets published content from the Next.js server, which strips coupon codes, hidden
-- sections and unpublished products first. Files are served by the public bucket URL.
alter table public.cms_documents enable row level security;
alter table public.cms_versions enable row level security;
alter table public.cms_media enable row level security;
alter table public.cms_collections enable row level security;
alter table public.cms_audit enable row level security;
alter table public.admin_users enable row level security;

-- Explicit grants: newer Supabase projects don't expose new tables to the API roles by default.
revoke all on public.cms_documents, public.cms_versions, public.cms_media, public.cms_collections, public.cms_audit, public.admin_users from anon, authenticated;
grant select on public.cms_documents, public.cms_versions, public.cms_media, public.cms_collections, public.cms_audit, public.admin_users to authenticated;
grant select, insert, update, delete on public.cms_documents, public.cms_versions, public.cms_media, public.cms_collections, public.cms_audit, public.admin_users to service_role;

drop policy if exists "admins read documents" on public.cms_documents;
create policy "admins read documents" on public.cms_documents for select to authenticated using ((select public.is_cms_admin()));
drop policy if exists "admins read versions" on public.cms_versions;
create policy "admins read versions" on public.cms_versions for select to authenticated using ((select public.is_cms_admin()));
drop policy if exists "admins read media" on public.cms_media;
create policy "admins read media" on public.cms_media for select to authenticated using ((select public.is_cms_admin()));
drop policy if exists "admins read collections" on public.cms_collections;
create policy "admins read collections" on public.cms_collections for select to authenticated using ((select public.is_cms_admin()));
drop policy if exists "admins read audit" on public.cms_audit;
create policy "admins read audit" on public.cms_audit for select to authenticated using ((select public.is_cms_admin()));
drop policy if exists "admins read admin_users" on public.admin_users;
create policy "admins read admin_users" on public.admin_users for select to authenticated using ((select public.is_cms_admin()));

-- Public bucket: files are readable by URL; only the server (service role) can write or list.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', true, 62914560, array['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif', 'video/mp4', 'video/webm'])
on conflict (id) do nothing;

-- Developer role, and which admin sections administrators see.
-- Additive: no existing account, role or data is changed. Can be run again safely.
--
-- A developer can do everything an administrator can, and also turns admin sections off and on.
-- Make somebody a developer from the Supabase SQL editor only (no API role can execute it):
--   select private.set_user_role('developer@example.com', 'developer');

alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check check (role in ('admin', 'developer', 'user'));

-- Everything an administrator may read, a developer may read.
create or replace function private.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = (select auth.uid()) and role in ('admin', 'developer') and account_status = 'active');
$$;

create or replace function private.set_user_role(p_email text, p_role text) returns void
language plpgsql set search_path = '' as $$
declare v_id uuid;
begin
  if p_role not in ('admin', 'developer', 'user') then raise exception 'Role must be admin, developer or user'; end if;
  perform pg_advisory_xact_lock(hashtextextended('vetrillai.bootstrap_admin', 0));
  select id into v_id from auth.users where lower(email) = lower(trim(p_email)) and email_confirmed_at is not null;
  if v_id is null then raise exception 'No verified account uses that email. Ask them to sign in once first.'; end if;
  if p_role <> 'admin' and exists (select 1 from public.profiles where id = v_id and role = 'admin')
    and not exists (select 1 from public.profiles where role = 'admin' and account_status = 'active' and id <> v_id) then
    raise exception 'This is the only administrator. Promote the new one first.';
  end if;
  update public.profiles set role = p_role where id = v_id;
  insert into public.audit_logs (actor, action, resource_type, resource_id, detail) values ('sql editor', 'admin.role', 'profile', v_id::text, p_role);
end $$;

/* ------------------------------------------------------------------ */
/* Admin sections                                                      */
/* ------------------------------------------------------------------ */

-- One row per section that was ever turned off. The name is the address after /admin/.
create table if not exists public.admin_sections (
  section text primary key check (section ~ '^[a-z]+(/[a-z]+)?$' and section not in ('dashboard', 'analytics', 'products', 'customers')),
  hidden boolean not null,
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles(id) on delete set null
);
comment on table public.admin_sections is 'Sections hidden from administrators by a developer. Dashboard, Analytics, Products and Customers can never be hidden.';

alter table public.admin_sections enable row level security;
revoke all on public.admin_sections from anon, authenticated;
grant select on public.admin_sections to authenticated;
grant select, insert, update, delete on public.admin_sections to service_role;
drop policy if exists "admins read" on public.admin_sections;
create policy "admins read" on public.admin_sections for select to authenticated using ((select private.is_admin()));

-- Website management starts hidden. A later choice by a developer is kept when this file runs again.
insert into public.admin_sections (section, hidden)
select s, true from unnest(array['website/homepage', 'website/pages', 'website/header', 'website/footer', 'website/design', 'website/media', 'website/preview', 'website/versions']) s
on conflict (section) do nothing;

-- Open admin panels change at once.
create or replace function private.on_admin_sections_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.emit('admin', 'sections', '{}'::jsonb);
  return null;
end $$;
create or replace trigger admin_sections_notify after insert or update or delete on public.admin_sections
  for each statement execute function private.on_admin_sections_change();

-- The server calls this for a signed-in developer. The role is checked here again.
create or replace function public.set_admin_sections(p_sections text[], p_hidden boolean, p_actor uuid) returns void
language plpgsql security invoker set search_path = '' as $$
declare v_email text;
begin
  select email into v_email from public.profiles where id = p_actor and role = 'developer' and account_status = 'active';
  if v_email is null then raise exception 'Only a developer can change admin sections'; end if;
  insert into public.admin_sections as a (section, hidden, updated_by)
    select distinct s, p_hidden, p_actor from unnest(p_sections) s
    on conflict (section) do update set hidden = excluded.hidden, updated_at = now(), updated_by = excluded.updated_by;
  insert into public.audit_logs (actor_id, actor, action, resource_type, resource_id, detail)
    values (p_actor, v_email, case when p_hidden then 'admin.sections.hide' else 'admin.sections.show' end, 'admin_section', '', left(array_to_string(p_sections, ', '), 500));
end $$;
revoke all on function public.set_admin_sections(text[], boolean, uuid) from public, anon, authenticated;
grant execute on function public.set_admin_sections(text[], boolean, uuid) to service_role;

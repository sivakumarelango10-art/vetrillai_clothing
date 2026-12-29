-- More changes are announced to open admin panels: drafts, files, reviews, messages, customers and the error log.
-- Only triggers and functions: no table or row is changed. Can be run again safely.
-- As before, a message says that something changed, never what is in it.

create or replace function private.on_draft_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.emit('admin', 'draft', jsonb_build_object('revision', new.revision));
  return null;
end $$;
create or replace trigger cms_documents_notify after insert or update of revision on public.cms_documents
  for each row when (new.id = 'draft') execute function private.on_draft_change();

-- One message per statement, however many rows it touches. The trigger's argument is the topic.
create or replace function private.announce_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.emit('admin', tg_argv[0], '{}'::jsonb);
  return null;
end $$;
create or replace trigger cms_media_notify after insert or update or delete on public.cms_media
  for each statement execute function private.announce_change('media');
create or replace trigger contact_messages_notify after update or delete on public.contact_messages
  for each statement execute function private.announce_change('inbox');
create or replace trigger product_reviews_notify after update or delete on public.product_reviews
  for each statement execute function private.announce_change('inbox');
create or replace trigger newsletter_notify after insert or delete on public.newsletter_subscribers
  for each statement execute function private.announce_change('inbox');
create or replace trigger restock_notify after insert or delete on public.restock_requests
  for each statement execute function private.announce_change('inbox');
create or replace trigger profiles_notify_admin after update of role, account_status, full_name on public.profiles
  for each statement execute function private.announce_change('customer');
create or replace trigger error_log_notify after insert or update on public.error_log
  for each statement execute function private.announce_change('errors');

revoke execute on function private.on_draft_change(), private.announce_change() from public, anon, authenticated;

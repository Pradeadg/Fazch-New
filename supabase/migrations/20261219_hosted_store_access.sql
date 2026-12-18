-- PostgREST check for the separate commerce service credential. It returns no data.
create or replace function public.fazch_hosted_store_access() returns boolean
language sql stable security invoker set search_path = pg_catalog
as $$ select current_user = 'service_role' $$;
revoke all on function public.fazch_hosted_store_access() from public, anon, authenticated;
grant execute on function public.fazch_hosted_store_access() to service_role;

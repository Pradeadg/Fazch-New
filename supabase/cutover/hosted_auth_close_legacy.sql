-- Run only in a disposable fixture or after explicit cutover approval.
-- Provision the singleton installation/state and complete the identity mapping review first.
begin;

-- The legacy RLS policies delegate admin access to this function. The hosted
-- Express guard authorizes server-side data access using its separate identity store.
create or replace function public.is_admin()
returns boolean language sql stable security invoker set search_path = pg_catalog
as $$ select false $$;

-- Preserve profile self-service columns while preventing direct role, password,
-- or identity changes and reads of the legacy password hash.
revoke select, update on public.profiles from public, anon, authenticated;
grant select (id, auth_user_id, email, full_name, phone, avatar_url, role, created_at)
  on public.profiles to authenticated;
grant update (full_name, phone, avatar_url) on public.profiles to authenticated;

do $$
begin
  if (select count(*) from fazch_auth.state) <> 1 then
    raise exception 'A single installation must be provisioned first';
  end if;
end;
$$;
update fazch_auth.installation set legacy_closed_at = now() where legacy_closed_at is null;
commit;

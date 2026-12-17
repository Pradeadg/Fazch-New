-- Run only in a fixture or after explicit approval and the documented drain.
begin;
set local lock_timeout = '5s';

do $$
declare
  binding fazch_auth.installation%rowtype;
  snapshot jsonb;
  mapping jsonb;
  prepared jsonb;
  chosen text;
  enrolled jsonb;
  accounts jsonb;
  existing_matches integer;
  matching_account jsonb;
  inventory jsonb;
  profiles_with_email text[];
begin
  -- Serialize with requests that write preparation evidence.
  select document into strict snapshot from fazch_auth.state for update;
  select * into strict binding from fazch_auth.installation for update;
  lock table public.profiles, public.site_settings in share row exclusive mode;
  mapping := snapshot #> '{auth,installation,legacy}';
  prepared := snapshot #> '{auth,installation,preparedOwner}';
  chosen := prepared->>'userId';
  enrolled := prepared->'factors';
  select count(*) into existing_matches from jsonb_array_elements(snapshot->'users') a
    where a->>'id' = chosen or lower(a->>'email') = binding.setup_email;
  select a into matching_account from jsonb_array_elements(snapshot->'users') a
    where a->>'id' = chosen and lower(a->>'email') = binding.setup_email;

  select coalesce(jsonb_agg(id order by id collate "C"), '[]') into inventory
    from public.profiles where role = 'admin' or id = 'admin-root';
  select coalesce(array_agg(id), '{}') into profiles_with_email
    from public.profiles where lower(email) = binding.setup_email;

  if not binding.setup_preparation_open or binding.legacy_retired_at is not null
    or (snapshot #>> '{auth,installation,id}') is distinct from binding.id::text
    or (snapshot #>> '{auth,installation,origin}') is distinct from binding.origin
    or (snapshot #>> '{auth,installation,name}') is distinct from binding.store_name
    or snapshot #> '{auth,installation,owner}' is not null
    or prepared->>'email' is distinct from binding.setup_email
    or not coalesce(length(chosen) > 0 and length(prepared->>'passwordHash') > 0, false)
    or jsonb_typeof(prepared->'verifiedAt') is distinct from 'number'
    or jsonb_typeof(prepared->'existing') is distinct from 'boolean'
    or (case when (prepared->>'existing')::boolean then
      existing_matches <> 1 or matching_account->>'passwordHash' is distinct from prepared->>'passwordHash'
      else existing_matches <> 0 end)
    or not coalesce((enrolled #>> '{totp,secret}' ~ '^[A-Z2-7]+$'
      and jsonb_typeof(enrolled #> '{totp,lastStep}') = 'number')
      or exists (select 1 from jsonb_array_elements(coalesce(enrolled->'passkeys', '[]')) p
        where length(p->>'id') > 0 and length(p->>'publicKey') > 0), false)
    or not coalesce(mapping->>'approval' ~ '^[A-Za-z0-9_-]{3,80}$', false)
    or jsonb_typeof(mapping->'ids') is distinct from 'array'
    or jsonb_array_length(mapping->'ids') is distinct from jsonb_array_length(inventory)
    or not (inventory @> (mapping->'ids') and inventory <@ (mapping->'ids'))
    or mapping->'bootstrap' is distinct from to_jsonb(exists (
      select 1 from public.site_settings where key = 'admin_credential'
    ))
    or (mapping->>'profileId' is null and (cardinality(profiles_with_email) <> 0
      or exists (select 1 from public.profiles where id = chosen)))
    or (mapping->>'profileId' is not null and (mapping->>'profileId' <> chosen
      or profiles_with_email <> array[chosen]))
    or not exists (
      select 1 from jsonb_array_elements(snapshot #> '{auth,audit}') a
      where a->>'action' = 'legacy_owner_prepared' and a->>'userId' = chosen
        and a->>'installationId' = binding.id::text
        and a->'at' = prepared->'verifiedAt'
        and a->'approvals' = jsonb_build_array(mapping->>'approval') and a->'legacyIds' = mapping->'ids'
        and a->'legacyBootstrap' = mapping->'bootstrap'
        and a->>'legacyProfileId' is not distinct from mapping->>'profileId'
    )
  then
    raise exception 'Cutover requires a verified owner, proved factor and reviewed current mapping';
  end if;

  select coalesce(jsonb_agg(case when a->>'role' = 'admin' then jsonb_set(a, '{role}', '"user"') else a end order by position), '[]')
    into accounts from jsonb_array_elements(snapshot->'users') with ordinality as users(a, position)
    where a->>'id' is distinct from chosen;
  matching_account := coalesce(matching_account, jsonb_build_object(
    'id', chosen, 'email', binding.setup_email, 'fullName', 'Pemilik Toko', 'phone', '',
    'passwordHash', prepared->>'passwordHash', 'createdAt', now(),
    'addresses', jsonb_build_array(), 'wishlistProductIds', jsonb_build_array(), 'cartItems', jsonb_build_array()));
  matching_account := matching_account || jsonb_build_object('role', 'admin', 'emailVerifiedAt',
    case when jsonb_typeof(matching_account->'emailVerifiedAt') = 'number'
      then matching_account->'emailVerifiedAt' else prepared->'verifiedAt' end);
  snapshot := jsonb_set(snapshot, '{users}', accounts || jsonb_build_array(matching_account));
  snapshot := jsonb_set(snapshot, '{auth,installation,owner}', jsonb_build_object('userId', chosen, 'email', binding.setup_email));
  snapshot := jsonb_set(snapshot, '{auth,factors}', jsonb_build_object(chosen, enrolled));
  snapshot := jsonb_set(snapshot, '{auth,links}', '{}');
  snapshot := jsonb_set(snapshot, '{auth,sessions}', '{}');
  snapshot := jsonb_set(snapshot, '{auth,ownerGrants}', '{}');
  snapshot := snapshot #- '{auth,enrollment}' #- '{auth,installation,legacy}' #- '{auth,installation,preparedOwner}';
  update public.profiles set role = 'user' where role = 'admin';
  delete from public.site_settings where key = 'admin_credential';
  update fazch_auth.state set document = jsonb_set(
      snapshot, '{auth,audit}', (snapshot #> '{auth,audit}') || jsonb_build_array(jsonb_build_object(
        'action', 'legacy_owner_mapped', 'installationId', binding.id, 'userId', chosen,
        'at', floor(extract(epoch from clock_timestamp()) * 1000), 'legacyIds', inventory,
        'approvals', jsonb_build_array(mapping->>'approval'), 'legacyProfileId', mapping->>'profileId',
        'legacyBootstrap', mapping->'bootstrap')))
    where installation_id = binding.id;
end;
$$;

create or replace function public.is_admin()
returns boolean language sql stable security invoker set search_path = pg_catalog
as $$ select false $$;

revoke select, update on public.profiles from public, anon, authenticated;
grant select (id, auth_user_id, email, full_name, phone, avatar_url, role, created_at)
  on public.profiles to authenticated;
grant update (full_name, phone, avatar_url) on public.profiles to authenticated;

update fazch_auth.installation
set setup_preparation_open = false, legacy_retired_at = now(), legacy_closed_at = now();
commit;

-- Install the private auth schema. Provisioning and legacy cutover are separate.
create schema fazch_auth;
revoke all on schema fazch_auth from public, anon, authenticated, service_role;

create role fazch_auth_runtime nologin noinherit nobypassrls;
grant usage on schema fazch_auth to fazch_auth_runtime;

create table fazch_auth.installation (
  singleton boolean primary key default true check (singleton),
  id uuid unique not null,
  origin text unique not null check (origin ~ '^https://[a-z0-9.-]+$'),
  store_name text not null check (length(store_name) between 2 and 100),
  setup_email text not null check (setup_email = lower(setup_email)),
  legacy_closed_at timestamptz
);

create table fazch_auth.state (
  installation_id uuid primary key references fazch_auth.installation(id),
  document jsonb not null default '{"users":[],"auth":{"sessions":{},"links":{},"factors":{},"audit":[],"ownerGrants":{}}}',
  check (jsonb_typeof(document->'users') is not distinct from 'array'),
  check (jsonb_typeof(document->'auth') is not distinct from 'object'),
  check ((document #>> '{auth,installation,id}') is null or
    (document #>> '{auth,installation,id}') = installation_id::text)
);

create function fazch_auth.keep_owner_assignment() returns trigger
language plpgsql set search_path = pg_catalog as $$
begin
  if old.document #>> '{auth,installation,owner,userId}' is not null
      and new.document #>> '{auth,installation,owner,userId}' is null then
    raise exception 'The owner assignment cannot be cleared';
  end if;
  if new.document #>> '{auth,installation,owner,userId}' is not null and 1 <> (
    select count(*) from jsonb_array_elements(new.document->'users') as account
    where account->>'id' = new.document #>> '{auth,installation,owner,userId}'
      and lower(account->>'email') = new.document #>> '{auth,installation,owner,email}'
      and jsonb_typeof(account->'emailVerifiedAt') = 'number'
  ) then
    raise exception 'The owner assignment must reference a verified account';
  end if;
  return new;
end;
$$;
revoke all on function fazch_auth.keep_owner_assignment() from public, anon, authenticated, service_role;
create trigger keep_owner_assignment before update on fazch_auth.state
  for each row execute function fazch_auth.keep_owner_assignment();

create table fazch_auth.outbox (
  id uuid primary key,
  installation_id uuid not null references fazch_auth.installation(id),
  payload text not null,
  expires_at timestamptz not null,
  available_at timestamptz not null default now(),
  attempts integer not null default 0,
  lease uuid
);
create index on fazch_auth.outbox (installation_id, available_at);

revoke all on all tables in schema fazch_auth from public, anon, authenticated, service_role;
alter table fazch_auth.installation enable row level security;
alter table fazch_auth.state enable row level security;
alter table fazch_auth.outbox enable row level security;

create policy installation_read on fazch_auth.installation for select to fazch_auth_runtime using (true);
create policy state_access on fazch_auth.state for all to fazch_auth_runtime
  using (exists (select 1 from fazch_auth.installation i where i.id = installation_id and i.legacy_closed_at is not null));
create policy outbox_access on fazch_auth.outbox for all to fazch_auth_runtime
  using (exists (select 1 from fazch_auth.installation i where i.id = installation_id and i.legacy_closed_at is not null));

grant select on fazch_auth.installation to fazch_auth_runtime;
grant select, update (document) on fazch_auth.state to fazch_auth_runtime;
grant select, insert, delete, update (available_at, attempts, lease) on fazch_auth.outbox to fazch_auth_runtime;

-- PostgREST check for the separate commerce service credential. It returns no data.
create function public.fazch_hosted_store_access() returns boolean
language sql stable security invoker set search_path = pg_catalog
as $$ select current_user = 'service_role' $$;
revoke all on function public.fazch_hosted_store_access() from public, anon, authenticated;
grant execute on function public.fazch_hosted_store_access() to service_role;

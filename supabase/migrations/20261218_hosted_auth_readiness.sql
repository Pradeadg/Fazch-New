-- Existing installations default to closed preparation and require review.
alter table fazch_auth.installation
  add column setup_preparation_open boolean not null default false,
  add column legacy_retired_at timestamptz,
  add constraint preparation_before_retirement check (
    not setup_preparation_open or (legacy_closed_at is null and legacy_retired_at is null)
  );

alter policy state_access on fazch_auth.state to fazch_auth_runtime
  using (exists (select 1 from fazch_auth.installation i where i.id = installation_id
    and ((i.legacy_closed_at is not null and i.legacy_retired_at is not null) or i.setup_preparation_open)));
alter policy outbox_access on fazch_auth.outbox to fazch_auth_runtime
  using (exists (select 1 from fazch_auth.installation i where i.id = installation_id
    and ((i.legacy_closed_at is not null and i.legacy_retired_at is not null) or i.setup_preparation_open)));

create table fazch_auth.mail_failure (
  installation_id uuid not null references fazch_auth.installation(id),
  -- UTC daily totals retain no message identifier, recipient or payload.
  day date not null,
  reason text not null check (reason in ('expired', 'attempts_exhausted', 'rejected', 'invalid_payload')),
  total bigint not null check (total > 0),
  primary key (installation_id, day, reason)
);
revoke all on fazch_auth.mail_failure from public, anon, authenticated, service_role;
alter table fazch_auth.mail_failure enable row level security;
create policy mail_failure_access on fazch_auth.mail_failure for all to fazch_auth_runtime
  using (exists (select 1 from fazch_auth.installation i where i.id = installation_id
    and ((i.legacy_closed_at is not null and i.legacy_retired_at is not null) or i.setup_preparation_open)));
grant select, insert, update (total) on fazch_auth.mail_failure to fazch_auth_runtime;

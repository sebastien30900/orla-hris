-- Vela, migration 0007: toggleable features.
-- A single version of Vela in production for all tenants. What varies from one tenant to another
-- is not the code version but which features are enabled.
-- Two kinds, not to be confused:
--   release: temporary technical feature flag, driven by the Vela team (progressive rollout,
--            kill switch). Removed from the code once the feature is open to 100 %.
--   option:  permanent functional customer option (e.g. benchmark, approval reminders).
--            Off by default, turned on by the HRIS Admin, optionally per role.

create table vela.feature (
  code            text primary key,            -- e.g. reporting.benchmark
  kind            text not null check (kind in ('release','option')),
  module          text not null,
  title           jsonb not null,
  description     jsonb not null,              -- shown in the release notes center
  default_enabled boolean not null default false,
  rollout_percent int not null default 0 check (rollout_percent between 0 and 100),  -- release only
  default_roles   text[],                      -- per-role option: roles enabled by default when turned on
  available_from  date not null default current_date,
  remove_after    date                         -- release: target date for removing the flag
);
grant select on vela.feature to vela_app;

-- Tenant choice: enablement and, for per-role options, the list of roles.
create table vela.tenant_feature (
  tenant_id    uuid not null default vela.current_tenant(),
  feature_code text not null references vela.feature(code),
  enabled      boolean not null,
  role_ids     uuid[],                         -- null = all roles
  changed_at   timestamptz not null default now(),
  primary key (tenant_id, feature_code)
);

-- Decision rule, the same for the API, the front end and the assistant.
create or replace function vela.feature_enabled(p_code text, p_role_ids uuid[] default null)
returns boolean language sql stable as $$
  select case
    when f.code is null then false
    when tf.enabled is not null then tf.enabled and (tf.role_ids is null or p_role_ids is null or tf.role_ids && p_role_ids)
    when f.kind = 'release' then f.default_enabled
         or (abs(hashtext(f.code || vela.current_tenant()::text)) % 100) < f.rollout_percent
    else f.default_enabled
  end
  from (select p_code as code) q
  left join vela.feature f on f.code = q.code
  left join vela.tenant_feature tf on tf.feature_code = q.code and tf.tenant_id = vela.current_tenant()
$$;

call vela.secure_tables();

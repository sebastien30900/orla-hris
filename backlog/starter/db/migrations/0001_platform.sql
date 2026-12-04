-- Vela, migration 0001 : socle plateforme
-- Multi tenant par Row Level Security, audit générique, outbox d'événements, idempotence.
-- Convention : chaque table métier porte tenant_id et la RLS filtre sur vela.current_tenant().

create extension if not exists btree_gist;   -- contraintes d'exclusion sur les périodes datées
create extension if not exists citext;

create schema if not exists vela;

-- Rôle applicatif : jamais propriétaire des tables, jamais BYPASSRLS.
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'vela_app') then
    create role vela_app nologin;
  end if;
end $$;
grant usage on schema vela to vela_app;

-- Contexte de requête posé par l'API dans chaque transaction (SET LOCAL).
create or replace function vela.current_tenant() returns uuid
language sql stable as $$
  select nullif(current_setting('vela.tenant_id', true), '')::uuid
$$;

create or replace function vela.current_actor() returns jsonb
language sql stable as $$
  select jsonb_build_object(
    'type',         nullif(current_setting('vela.actor_type', true), ''),
    'id',           nullif(current_setting('vela.actor_id', true), ''),
    'on_behalf_of', nullif(current_setting('vela.on_behalf_of', true), ''),
    'request_id',   nullif(current_setting('vela.request_id', true), ''),
    'conversation', nullif(current_setting('vela.ai_conversation_id', true), '')
  )
$$;

-- Tenants : seule table sans RLS, lue par le service d'authentification.
create table vela.tenant (
  id          uuid primary key default gen_random_uuid(),
  slug        citext not null unique,
  name        text not null,
  data_region text not null default 'fr-par',          -- résidence des données
  default_locale text not null default 'en',
  settings    jsonb not null default '{}'::jsonb,      -- ex. {"ceoApprovalMinGradeLevel": 12}
  created_at  timestamptz not null default now()
);

-- Journal d'audit : qui a changé quoi, quand, par quel canal (UI, API, assistant).
create table vela.audit_log (
  id          bigint generated always as identity primary key,
  tenant_id   uuid not null default vela.current_tenant(),
  at          timestamptz not null default now(),
  actor       jsonb not null default vela.current_actor(),
  action      text not null,               -- INSERT, UPDATE, DELETE
  entity      text not null,               -- nom de table
  entity_id   uuid,
  before      jsonb,
  after       jsonb
);
create index on vela.audit_log (tenant_id, entity, entity_id);

create or replace function vela.audit_trigger() returns trigger
language plpgsql as $$
begin
  insert into vela.audit_log(tenant_id, action, entity, entity_id, before, after)
  values (
    coalesce((case when tg_op = 'DELETE' then old.tenant_id else new.tenant_id end), vela.current_tenant()),
    tg_op, tg_table_name,
    case when (case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end)->>'id' ~ '^[0-9a-f-]{36}$'
         then ((case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end)->>'id')::uuid end,
    case when tg_op in ('UPDATE','DELETE') then to_jsonb(old) end,
    case when tg_op in ('INSERT','UPDATE') then to_jsonb(new) end
  );
  return null;
end $$;

-- Outbox transactionnelle : l'événement est écrit dans la même transaction que la donnée,
-- puis publié vers les webhooks et le bus par un worker (pas de perte, pas de doublon côté source).
create table vela.outbox_event (
  id           bigint generated always as identity primary key,
  event_id     uuid not null default gen_random_uuid() unique,
  tenant_id    uuid not null default vela.current_tenant(),
  type         text not null,              -- ex. position.created, employee.job_changed
  entity       text not null,
  entity_id    uuid not null,
  effective_date date,                     -- date d'effet métier, distincte de occurred_at
  payload      jsonb not null,
  occurred_at  timestamptz not null default now(),
  published_at timestamptz
);
create index outbox_unpublished on vela.outbox_event (id) where published_at is null;

create table vela.webhook_subscription (
  id          uuid primary key default gen_random_uuid(),
  tenant_id   uuid not null default vela.current_tenant(),
  url         text not null check (url like 'https://%'),
  secret      text not null,               -- chiffré au repos (KMS) en production
  event_types text[] not null,             -- ex. {employee.*, position.created}
  active      boolean not null default true,
  created_at  timestamptz not null default now()
);

create table vela.webhook_delivery (
  id              bigint generated always as identity primary key,
  tenant_id       uuid not null default vela.current_tenant(),
  subscription_id uuid not null references vela.webhook_subscription(id) on delete cascade,
  event_id        uuid not null references vela.outbox_event(event_id),
  attempt         int not null default 0,
  status          text not null default 'pending' check (status in ('pending','delivered','failed','dead')),
  response_code   int,
  next_retry_at   timestamptz not null default now(),
  unique (subscription_id, event_id)
);

-- Clients d'API (OAuth2 client credentials) pour les services tiers.
create table vela.api_client (
  id          uuid primary key default gen_random_uuid(),
  tenant_id   uuid not null default vela.current_tenant(),
  name        text not null,
  client_id   text not null unique,
  secret_hash text not null,
  scopes      text[] not null default '{}',   -- ex. {people:read, positions:read}
  created_at  timestamptz not null default now(),
  revoked_at  timestamptz
);

-- Idempotence des écritures (en-tête Idempotency-Key).
create table vela.idempotency_key (
  tenant_id    uuid not null default vela.current_tenant(),
  key          text not null,
  request_hash text not null,
  status_code  int,
  response     jsonb,
  created_at   timestamptz not null default now(),
  primary key (tenant_id, key)
);

-- Active la RLS et l'audit sur toutes les tables du schéma qui portent tenant_id.
-- À rappeler en fin de chaque migration qui crée des tables.
create or replace procedure vela.secure_tables() language plpgsql as $$
declare t record;
begin
  for t in
    select c.relname from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    join pg_attribute a on a.attrelid = c.oid and a.attname = 'tenant_id'
    where n.nspname = 'vela' and c.relkind = 'r'
  loop
    execute format('alter table vela.%I enable row level security', t.relname);
    execute format('alter table vela.%I force row level security', t.relname);
    execute format('drop policy if exists tenant_isolation on vela.%I', t.relname);
    execute format($p$create policy tenant_isolation on vela.%I
                     using (tenant_id = vela.current_tenant())
                     with check (tenant_id = vela.current_tenant())$p$, t.relname);
    execute format('grant select, insert, update, delete on vela.%I to vela_app', t.relname);
    if t.relname not in ('audit_log','outbox_event','webhook_delivery','idempotency_key','ai_usage') then
      execute format('drop trigger if exists audit on vela.%I', t.relname);
      execute format('create trigger audit after insert or update or delete on vela.%I
                      for each row execute function vela.audit_trigger()', t.relname);
    end if;
  end loop;
end $$;

-- Un client ne lit que sa propre ligne de tenant (noms et réglages des autres clients invisibles).
alter table vela.tenant enable row level security;
create policy own_tenant on vela.tenant to vela_app using (id = vela.current_tenant());
grant select on vela.tenant to vela_app;
call vela.secure_tables();

-- Vela, migration 0002 : structure d'organisation et architecture des emplois
-- Principe : un objet stable (id) et des versions datées [valid_from, valid_to).
-- valid_to exclusif, 'infinity' pour la version courante. Une contrainte d'exclusion
-- interdit deux versions qui se chevauchent pour le même objet.

create table vela.legal_entity (
  id           uuid primary key default gen_random_uuid(),
  tenant_id    uuid not null default vela.current_tenant(),
  code         text not null,
  name         text not null,
  country_code char(2) not null check (country_code ~ '^[A-Z]{2}$'),   -- ISO 3166-1, FR, GB...
  currency     char(3) not null,                                       -- ISO 4217, EUR, GBP...
  unique (tenant_id, code)
);

create table vela.location (
  id              uuid primary key default gen_random_uuid(),
  tenant_id       uuid not null default vela.current_tenant(),
  name            text not null,
  country_code    char(2) not null,
  legal_entity_id uuid references vela.legal_entity(id),
  timezone        text not null default 'Europe/Paris'
);

create table vela.cost_center (
  id              uuid primary key default gen_random_uuid(),
  tenant_id       uuid not null default vela.current_tenant(),
  code            text not null,
  name            text not null,
  legal_entity_id uuid references vela.legal_entity(id),
  unique (tenant_id, code)
);

-- Unités d'organisation (division, département, équipe), arbre daté.
create table vela.org_unit (
  id         uuid primary key default gen_random_uuid(),
  tenant_id  uuid not null default vela.current_tenant(),
  code       text not null,
  unique (tenant_id, code)
);

create table vela.org_unit_version (
  id             uuid primary key default gen_random_uuid(),
  tenant_id      uuid not null default vela.current_tenant(),
  org_unit_id    uuid not null references vela.org_unit(id),
  valid_from     date not null,
  valid_to       date not null default 'infinity',
  name           text not null,
  kind           text not null check (kind in ('company','division','department','team')),
  parent_id      uuid references vela.org_unit(id),
  cost_center_id uuid references vela.cost_center(id),
  status         text not null default 'active' check (status in ('active','inactive')),
  check (valid_from < valid_to),
  exclude using gist (tenant_id with =, org_unit_id with =, daterange(valid_from, valid_to) with &&)
);

-- Architecture des emplois : familles, emplois types, grades.
create table vela.job_family (
  id        uuid primary key default gen_random_uuid(),
  tenant_id uuid not null default vela.current_tenant(),
  code      text not null,
  name      jsonb not null,                 -- libellés traduits {"en": "...", "fr": "..."}
  unique (tenant_id, code)
);

create table vela.grade (
  id        uuid primary key default gen_random_uuid(),
  tenant_id uuid not null default vela.current_tenant(),
  code      text not null,                  -- ex. G10
  level     int not null,                   -- sert au seuil de validation CEO
  unique (tenant_id, code)
);

create table vela.job_profile (
  id            uuid primary key default gen_random_uuid(),
  tenant_id     uuid not null default vela.current_tenant(),
  code          text not null,
  title         jsonb not null,
  job_family_id uuid not null references vela.job_family(id),
  default_grade_id uuid references vela.grade(id),
  description   jsonb,                      -- fiche de poste, rédigée avec l'IA
  unique (tenant_id, code)
);

-- Bandes de salaire par grade et par pays, datées (revue annuelle des bandes).
create table vela.pay_range (
  id           uuid primary key default gen_random_uuid(),
  tenant_id    uuid not null default vela.current_tenant(),
  grade_id     uuid not null references vela.grade(id),
  country_code char(2) not null,
  currency     char(3) not null,
  min_amount   numeric(14,2) not null,
  mid_amount   numeric(14,2) not null,
  max_amount   numeric(14,2) not null,
  valid_from   date not null,
  valid_to     date not null default 'infinity',
  check (min_amount <= mid_amount and mid_amount <= max_amount),
  exclude using gist (tenant_id with =, grade_id with =, country_code with =, daterange(valid_from, valid_to) with &&)
);

call vela.secure_tables();

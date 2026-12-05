-- Orla, migration 0002: organization structure and job architecture
-- Principle: a stable object (id) and effective-dated versions [valid_from, valid_to).
-- valid_to is exclusive, 'infinity' for the current version. An exclusion constraint
-- forbids two overlapping versions of the same object.

create table orla.legal_entity (
  id           uuid primary key default gen_random_uuid(),
  tenant_id    uuid not null default orla.current_tenant(),
  code         text not null,
  name         text not null,
  country_code char(2) not null check (country_code ~ '^[A-Z]{2}$'),   -- ISO 3166-1, FR, GB...
  currency     char(3) not null,                                       -- ISO 4217, EUR, GBP...
  unique (tenant_id, code)
);

create table orla.location (
  id              uuid primary key default gen_random_uuid(),
  tenant_id       uuid not null default orla.current_tenant(),
  name            text not null,
  country_code    char(2) not null,
  legal_entity_id uuid references orla.legal_entity(id),
  timezone        text not null default 'Europe/Paris'
);

create table orla.cost_center (
  id              uuid primary key default gen_random_uuid(),
  tenant_id       uuid not null default orla.current_tenant(),
  code            text not null,
  name            text not null,
  legal_entity_id uuid references orla.legal_entity(id),
  unique (tenant_id, code)
);

-- Org units (division, department, team), effective-dated tree.
create table orla.org_unit (
  id         uuid primary key default gen_random_uuid(),
  tenant_id  uuid not null default orla.current_tenant(),
  code       text not null,
  unique (tenant_id, code)
);

create table orla.org_unit_version (
  id             uuid primary key default gen_random_uuid(),
  tenant_id      uuid not null default orla.current_tenant(),
  org_unit_id    uuid not null references orla.org_unit(id),
  valid_from     date not null,
  valid_to       date not null default 'infinity',
  name           text not null,
  kind           text not null check (kind in ('company','division','department','team')),
  parent_id      uuid references orla.org_unit(id),
  cost_center_id uuid references orla.cost_center(id),
  status         text not null default 'active' check (status in ('active','inactive')),
  check (valid_from < valid_to),
  exclude using gist (tenant_id with =, org_unit_id with =, daterange(valid_from, valid_to) with &&)
);

-- Job architecture: job families, job profiles, grades.
create table orla.job_family (
  id        uuid primary key default gen_random_uuid(),
  tenant_id uuid not null default orla.current_tenant(),
  code      text not null,
  name      jsonb not null,                 -- translated labels {"en": "...", "fr": "..."}
  unique (tenant_id, code)
);

create table orla.grade (
  id        uuid primary key default gen_random_uuid(),
  tenant_id uuid not null default orla.current_tenant(),
  code      text not null,                  -- e.g. G10
  level     int not null,                   -- used for the CEO approval threshold
  unique (tenant_id, code)
);

create table orla.job_profile (
  id            uuid primary key default gen_random_uuid(),
  tenant_id     uuid not null default orla.current_tenant(),
  code          text not null,
  title         jsonb not null,
  job_family_id uuid not null references orla.job_family(id),
  default_grade_id uuid references orla.grade(id),
  description   jsonb,                      -- job description, drafted with AI
  unique (tenant_id, code)
);

-- Pay ranges by grade and country, effective-dated (annual range review).
create table orla.pay_range (
  id           uuid primary key default gen_random_uuid(),
  tenant_id    uuid not null default orla.current_tenant(),
  grade_id     uuid not null references orla.grade(id),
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

call orla.secure_tables();

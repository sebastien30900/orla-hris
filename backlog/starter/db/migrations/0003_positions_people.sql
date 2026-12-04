-- Vela, migration 0003: positions (one position = one seat), people, employments, assignments.
-- A person's manager is never stored: it is derived from the parent position.
-- A reorganization therefore only touches positions, and the history stays accurate.

create table vela.position (
  id         uuid primary key default gen_random_uuid(),
  tenant_id  uuid not null default vela.current_tenant(),
  code       text not null,                -- e.g. POS-0421, readable and stable for payroll
  created_at timestamptz not null default now(),
  unique (tenant_id, code)
);

create table vela.position_version (
  id                 uuid primary key default gen_random_uuid(),
  tenant_id          uuid not null default vela.current_tenant(),
  position_id        uuid not null references vela.position(id),
  valid_from         date not null,
  valid_to           date not null default 'infinity',
  title              jsonb not null,
  job_profile_id     uuid references vela.job_profile(id),
  grade_id           uuid references vela.grade(id),
  org_unit_id        uuid not null references vela.org_unit(id),
  cost_center_id     uuid references vela.cost_center(id),
  legal_entity_id    uuid not null references vela.legal_entity(id),
  location_id        uuid references vela.location(id),
  parent_position_id uuid references vela.position(id),   -- the reporting line
  fte                numeric(4,3) not null default 1 check (fte > 0 and fte <= 1),
  status             text not null default 'active'
                     check (status in ('proposed','active','frozen','closed')),
  is_leadership      boolean not null default false,       -- flag restricted to HR
  to_be_recruited    boolean not null default false,       -- visible in the org chart (TBR)
  hrbp_position_id   uuid references vela.position(id),    -- HRBP attached to a position, not to a person
  check (valid_from < valid_to),
  check (parent_position_id is distinct from position_id),
  exclude using gist (tenant_id with =, position_id with =, daterange(valid_from, valid_to) with &&)
);
create index on vela.position_version (tenant_id, parent_position_id);

create table vela.person (
  id             uuid primary key default gen_random_uuid(),
  tenant_id      uuid not null default vela.current_tenant(),
  given_name     text not null,
  family_name    text not null,
  preferred_name text,
  work_email     citext,
  birth_date     date,                       -- personal data: personal module
  photo_url      text,
  locale         text not null default 'en',
  created_at     timestamptz not null default now(),
  unique (tenant_id, work_email)
);

-- Effective-dated personal data (address, marital status): a move is a new version.
create table vela.person_personal_version (
  id             uuid primary key default gen_random_uuid(),
  tenant_id      uuid not null default vela.current_tenant(),
  person_id      uuid not null references vela.person(id),
  valid_from     date not null,
  valid_to       date not null default 'infinity',
  address        jsonb,                      -- {line1, postalCode, city, countryCode}
  marital_status text,
  emergency_contact jsonb,
  exclude using gist (tenant_id with =, person_id with =, daterange(valid_from, valid_to) with &&)
);

-- Bank details and national ID number: application-level encryption (KMS envelope), never in clear text.
create table vela.person_sensitive (
  id              uuid primary key default gen_random_uuid(),
  tenant_id       uuid not null default vela.current_tenant(),
  person_id       uuid not null references vela.person(id),
  kind            text not null check (kind in ('bank_account','national_id')),
  valid_from      date not null,
  valid_to        date not null default 'infinity',
  ciphertext      bytea not null,
  key_id          text not null,
  last4           text,                      -- masked display: FR76 XXXX 1234
  exclude using gist (tenant_id with =, person_id with =, kind with =, daterange(valid_from, valid_to) with &&)
);

-- An employment contract with a legal entity. A rehire in the United Kingdom = a new employment
-- for the same person: the French history stays intact.
create table vela.employment (
  id               uuid primary key default gen_random_uuid(),
  tenant_id        uuid not null default vela.current_tenant(),
  person_id        uuid not null references vela.person(id),
  legal_entity_id  uuid not null references vela.legal_entity(id),
  employee_number  text not null,
  hire_date        date not null,
  end_date         date,                     -- last day worked, inclusive
  end_reason       text,
  rehire_eligible  boolean,
  probation_end    date,
  unique (tenant_id, employee_number),
  check (end_date is null or end_date >= hire_date)
);

-- Effective-dated assignment of an employment to a position (the "job info").
create table vela.assignment_version (
  id             uuid primary key default gen_random_uuid(),
  tenant_id      uuid not null default vela.current_tenant(),
  employment_id  uuid not null references vela.employment(id),
  position_id    uuid not null references vela.position(id),
  valid_from     date not null,
  valid_to       date not null default 'infinity',
  fte            numeric(4,3) not null default 1,
  contract_type  text not null default 'permanent' check (contract_type in ('permanent','fixed_term','apprentice','intern','contractor')),
  weekly_hours   numeric(5,2),
  event_id       uuid,                       -- the HR event that produced this version
  exclude using gist (tenant_id with =, employment_id with =, daterange(valid_from, valid_to) with &&)
);
create index on vela.assignment_version (tenant_id, position_id);

-- HR events: the "reason" for each version (hire, transfer, promotion, departure...).
create table vela.hr_event (
  id             uuid primary key default gen_random_uuid(),
  tenant_id      uuid not null default vela.current_tenant(),
  person_id      uuid not null references vela.person(id),
  employment_id  uuid references vela.employment(id),
  type           text not null check (type in ('HIRE','REHIRE','TRANSFER','PROMOTION','PAY_CHANGE',
                                               'DATA_CHANGE','LEAVE_START','LEAVE_END','TERMINATION','REORG')),
  reason         text,                       -- configurable sub-reason, e.g. HIRE/NEW_POSITION
  effective_date date not null,
  status         text not null default 'approved' check (status in ('draft','pending_approval','approved','rejected','cancelled')),
  source         text not null default 'ui' check (source in ('ui','assistant','api','import','workflow')),
  payload        jsonb not null default '{}'::jsonb,
  created_at     timestamptz not null default now()
);

-- Effective-dated compensation, component by component (base, target bonus, allowances...).
create table vela.compensation_version (
  id             uuid primary key default gen_random_uuid(),
  tenant_id      uuid not null default vela.current_tenant(),
  employment_id  uuid not null references vela.employment(id),
  component      text not null,              -- BASE, BONUS_TARGET, CAR_ALLOWANCE...
  amount         numeric(14,2) not null,
  currency       char(3) not null,
  frequency      text not null default 'annual' check (frequency in ('annual','monthly','hourly','one_off')),
  valid_from     date not null,
  valid_to       date not null default 'infinity',
  event_id       uuid references vela.hr_event(id),
  exclude using gist (tenant_id with =, employment_id with =, component with =, daterange(valid_from, valid_to) with &&)
);

-- High potential flag on the person, restricted to HR, effective-dated.
create table vela.talent_flag (
  id         uuid primary key default gen_random_uuid(),
  tenant_id  uuid not null default vela.current_tenant(),
  person_id  uuid not null references vela.person(id),
  flag       text not null check (flag in ('high_potential','key_people','flight_risk')),
  valid_from date not null,
  valid_to   date not null default 'infinity',
  note       text,
  exclude using gist (tenant_id with =, person_id with =, flag with =, daterange(valid_from, valid_to) with &&)
);

-- As-of read: the version of each position valid on a given day.
create or replace function vela.positions_at(at date)
returns setof vela.position_version language sql stable as $$
  select * from vela.position_version
  where valid_from <= at and at < valid_to and status <> 'closed'
$$;

-- Org chart as of a date: positions, incumbents, vacancies and future arrivals (one position = one seat).
create or replace function vela.org_chart(at date)
returns table (
  position_id uuid, parent_position_id uuid, title jsonb, org_unit_id uuid, grade_id uuid,
  is_leadership boolean, to_be_recruited boolean,
  incumbent_person_id uuid, incumbent_name text,
  is_vacant boolean, future_person_id uuid, future_start date
) language sql stable as $$
  with p as (select * from vela.positions_at(at)),
  cur as (
    select a.position_id, e.person_id
    from vela.assignment_version a join vela.employment e on e.id = a.employment_id
    where a.valid_from <= at and at < a.valid_to
  ),
  fut as (
    select distinct on (a.position_id) a.position_id, e.person_id, a.valid_from
    from vela.assignment_version a join vela.employment e on e.id = a.employment_id
    where a.valid_from > at
    order by a.position_id, a.valid_from
  )
  select p.position_id, p.parent_position_id, p.title, p.org_unit_id, p.grade_id,
         p.is_leadership, p.to_be_recruited,
         cur.person_id, per.given_name || ' ' || per.family_name,
         cur.person_id is null, fut.person_id, fut.valid_from
  from p
  left join cur on cur.position_id = p.position_id
  left join vela.person per on per.id = cur.person_id
  left join fut on fut.position_id = p.position_id and cur.person_id is null
$$;

-- Manager as of a date: walk up the parent positions until an incumbent is found
-- (if the direct manager's position is vacant, the next level up approves).
create or replace function vela.manager_of(p_employment uuid, at date)
returns uuid language sql stable as $$
  with recursive up as (
    select pv.parent_position_id as pos, 1 as depth
    from vela.assignment_version a
    join vela.position_version pv on pv.position_id = a.position_id and pv.valid_from <= at and at < pv.valid_to
    where a.employment_id = p_employment and a.valid_from <= at and at < a.valid_to
    union all
    select pv.parent_position_id, up.depth + 1
    from up join vela.position_version pv on pv.position_id = up.pos and pv.valid_from <= at and at < pv.valid_to
    where up.pos is not null and up.depth < 20
      and not exists (select 1 from vela.assignment_version a2
                      where a2.position_id = up.pos and a2.valid_from <= at and at < a2.valid_to)
  )
  select e.person_id
  from up
  join vela.assignment_version a on a.position_id = up.pos and a.valid_from <= at and at < a.valid_to
  join vela.employment e on e.id = a.employment_id
  order by up.depth limit 1
$$;

-- Pro rata: amount due over a period, taking each salary version into account.
-- Demo example: bonus calculated on two successive salaries within the year.
create or replace function vela.prorata(p_employment uuid, p_component text, p_from date, p_to date)
returns numeric language sql stable as $$
  select coalesce(round(sum(
           c.amount * (least(c.valid_to, p_to + 1) - greatest(c.valid_from, p_from))
                    / (p_to + 1 - p_from)::numeric
         ), 2), 0)
  from vela.compensation_version c
  where c.employment_id = p_employment and c.component = p_component
    and c.frequency = 'annual'
    and daterange(c.valid_from, c.valid_to) && daterange(p_from, p_to + 1)
$$;

call vela.secure_tables();

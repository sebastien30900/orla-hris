-- Orla, migration 0006: benchmark across customer companies.
-- Principle: no query ever reads the HR data of more than one tenant.
-- 1. Each tenant that enabled the benchmark publishes its own aggregated KPIs every night
--    (already above the internal thresholds: 5 people, 10 for pay data) into benchmark.contribution.
-- 2. A dedicated job, with a database role that sees ONLY that table, computes peer statistics
--    by sector and headcount band, and only publishes a value if at least 5 companies contribute
--    and none weighs more than 50 % of the total (dominance rule).
-- 3. Tenants read benchmark.peer_stat, which contains no tenant identifier.
-- "Give to get" rule: only contributing tenants can see their peers.

alter table orla.tenant
  add column sector text,                       -- sector code (NAF, the French industry classification, or Orla's own), e.g. 'software'
  add column headcount_band text check (headcount_band in ('1-49','50-199','200-499','500-999','1000-4999','5000+')),
  add column benchmark_opt_in boolean not null default false,
  add column benchmark_opt_in_at timestamptz;   -- dated contractual consent, revocable

create schema if not exists benchmark;

do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'orla_benchmark') then
    create role orla_benchmark nologin;          -- role of the aggregation job, with no access to HR data
  end if;
end $$;

-- Only ratios and percentages are compared between companies, never raw numbers such as a headcount.
create table benchmark.comparable_kpi (
  kpi_code text primary key,
  unit     text not null check (unit in ('percent', 'ratio'))
);
insert into benchmark.comparable_kpi(kpi_code, unit) values
  ('turnover_rate', 'percent'), ('voluntary_turnover_rate', 'percent'), ('absenteeism_rate', 'percent'),
  ('time_to_fill_ratio', 'ratio'), ('offer_acceptance_rate', 'percent'), ('women_in_management_rate', 'percent'),
  ('training_access_rate', 'percent'), ('promotion_rate', 'percent'), ('compa_ratio', 'ratio'),
  ('gender_pay_gap_rate', 'percent'), ('payroll_cost_per_revenue_rate', 'percent'), ('span_of_control_ratio', 'ratio'),
  ('engagement_favorable_rate', 'percent');
grant usage on schema benchmark to orla_app, orla_benchmark;
grant select on benchmark.comparable_kpi to orla_app, orla_benchmark;

-- Contributions: one row per tenant, KPI and period. Written under RLS by the tenant itself.
create table benchmark.contribution (
  tenant_id     uuid not null default orla.current_tenant(),
  kpi_code      text not null references benchmark.comparable_kpi,  -- ratios and percentages only
  period        text not null,                 -- e.g. 2026-11 or 2026-Q4
  dimension     text not null default 'all',   -- e.g. all, job_family:product
  value         numeric not null,
  population    int not null check (population >= 5),
  computed_at   timestamptz not null default now(),
  primary key (tenant_id, kpi_code, period, dimension)
);
alter table benchmark.contribution enable row level security;
alter table benchmark.contribution force row level security;
create policy own_rows on benchmark.contribution to orla_app
  using (tenant_id = orla.current_tenant()) with check (tenant_id = orla.current_tenant());
create policy aggregator on benchmark.contribution to orla_benchmark using (true);
grant usage on schema benchmark to orla_app, orla_benchmark;
grant select, insert, update, delete on benchmark.contribution to orla_app;
grant select on benchmark.contribution to orla_benchmark;
grant select on orla.tenant to orla_benchmark;

-- Peer statistics: no tenant identifier, readable by every contributing tenant.
create table benchmark.peer_stat (
  kpi_code       text not null,
  period         text not null,
  dimension      text not null,
  sector         text not null,                -- '*' = all sectors
  headcount_band text not null,                -- '*' = all sizes
  companies      int not null check (companies >= 5),
  p25 numeric, median numeric, p75 numeric, mean numeric,
  computed_at    timestamptz not null default now(),
  primary key (kpi_code, period, dimension, sector, headcount_band)
);
grant usage on schema benchmark to orla_app;
grant select on benchmark.peer_stat to orla_app;
grant select, insert, update, delete on benchmark.peer_stat to orla_benchmark;

-- Peer computation, called every night by the job (orla_benchmark role).
-- security definer: runs with the migration owner's privileges; only returns a count.
create or replace function benchmark.refresh_peer_stats(p_period text) returns int
language plpgsql security definer set search_path = benchmark, orla, pg_temp as $$
declare n int;
begin
  delete from benchmark.peer_stat where period = p_period;
  with c as (
    select c.*, t.sector, t.headcount_band
    from benchmark.contribution c join orla.tenant t on t.id = c.tenant_id
    where c.period = p_period and t.benchmark_opt_in and t.sector is not null and t.headcount_band is not null
  ),
  segments as (
    select kpi_code, dimension, sector, headcount_band, value, population, tenant_id from c
    union all select kpi_code, dimension, sector, '*', value, population, tenant_id from c
    union all select kpi_code, dimension, '*', headcount_band, value, population, tenant_id from c
    union all select kpi_code, dimension, '*', '*', value, population, tenant_id from c
  ),
  agg as (
    select kpi_code, dimension, sector, headcount_band,
           count(distinct tenant_id) as companies,
           max(population)::numeric / sum(population) as dominance,
           percentile_cont(0.25) within group (order by value) as p25,
           percentile_cont(0.5)  within group (order by value) as median,
           percentile_cont(0.75) within group (order by value) as p75,
           avg(value) as mean
    from segments group by 1, 2, 3, 4
  )
  insert into benchmark.peer_stat(kpi_code, period, dimension, sector, headcount_band, companies, p25, median, p75, mean)
  select kpi_code, p_period, dimension, sector, headcount_band, companies, p25, median, p75, mean
  from agg where companies >= 5 and dominance <= 0.5;
  get diagnostics n = row_count;
  return n;
end $$;
revoke execute on function benchmark.refresh_peer_stats(text) from public;
grant execute on function benchmark.refresh_peer_stats(text) to orla_benchmark;

-- Peers of the current tenant for a KPI, at the finest level that has enough companies:
-- sector and size, then sector (all sizes), then size (all sectors), then all companies.
-- level tells the screen which comparison is shown, so that a wider one is always stated.
-- Returns nothing if the tenant has not enabled the benchmark (give to get).
create or replace function benchmark.peers(p_kpi text, p_period text, p_dimension text default 'all')
returns table (level text, sector text, headcount_band text, companies int, p25 numeric, median numeric, p75 numeric)
language sql stable as $$
  with me as (
    select t.sector, t.headcount_band from orla.tenant t
    where t.id = orla.current_tenant() and t.benchmark_opt_in
  ), candidates as (
    select 1 as rank, 'sector_and_size' as level, me.sector, me.headcount_band from me
    union all select 2, 'sector', me.sector, '*' from me
    union all select 3, 'size', '*', me.headcount_band from me
    union all select 4, 'all', '*', '*' from me
  )
  select c.level, s.sector, s.headcount_band, s.companies, s.p25, s.median, s.p75
  from candidates c
  join benchmark.peer_stat s on s.kpi_code = p_kpi and s.period = p_period and s.dimension = p_dimension
   and s.sector = c.sector and s.headcount_band = c.headcount_band
  order by c.rank limit 1
$$;
grant execute on function benchmark.peers(text, text, text) to orla_app;


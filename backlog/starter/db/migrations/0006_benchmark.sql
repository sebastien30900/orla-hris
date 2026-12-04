-- Vela, migration 0006 : benchmark entre entreprises clientes.
-- Principe : aucune requête ne lit jamais les données RH de plusieurs clients.
-- 1. Chaque client qui a activé le benchmark publie chaque nuit ses propres indicateurs agrégés
--    (déjà au dessus des seuils internes : 5 personnes, 10 pour le salarial) dans benchmark.contribution.
-- 2. Un job dédié, avec un rôle de base qui ne voit QUE cette table, calcule les statistiques de pairs
--    par secteur et tranche d'effectif, et ne publie une valeur que si au moins 5 entreprises contribuent
--    et qu'aucune ne pèse plus de 50 % du total (règle de dominance).
-- 3. Les clients lisent benchmark.peer_stat, qui ne contient aucun identifiant de client.
-- Règle "donnant donnant" : seuls les clients qui contribuent peuvent voir les pairs.

alter table vela.tenant
  add column sector text,                       -- code secteur (NAF ou nomenclature Vela), ex. 'software'
  add column headcount_band text check (headcount_band in ('1-49','50-199','200-499','500-999','1000-4999','5000+')),
  add column benchmark_opt_in boolean not null default false,
  add column benchmark_opt_in_at timestamptz;   -- accord contractuel daté, révocable

create schema if not exists benchmark;

do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'vela_benchmark') then
    create role vela_benchmark nologin;          -- rôle du job d'agrégation, sans accès aux données RH
  end if;
end $$;

-- Contributions : une ligne par client, indicateur et période. Écrite sous RLS par le client lui même.
create table benchmark.contribution (
  tenant_id     uuid not null default vela.current_tenant(),
  kpi_code      text not null,                 -- uniquement des indicateurs comparables (taux, médianes, ratios)
  period        text not null,                 -- ex. 2026-11 ou 2026-Q4
  dimension     text not null default 'all',   -- ex. all, job_family:product
  value         numeric not null,
  population    int not null check (population >= 5),
  computed_at   timestamptz not null default now(),
  primary key (tenant_id, kpi_code, period, dimension)
);
alter table benchmark.contribution enable row level security;
alter table benchmark.contribution force row level security;
create policy own_rows on benchmark.contribution to vela_app
  using (tenant_id = vela.current_tenant()) with check (tenant_id = vela.current_tenant());
create policy aggregator on benchmark.contribution to vela_benchmark using (true);
grant usage on schema benchmark to vela_app, vela_benchmark;
grant select, insert, update, delete on benchmark.contribution to vela_app;
grant select on benchmark.contribution to vela_benchmark;
grant select on vela.tenant to vela_benchmark;

-- Statistiques de pairs : sans identifiant de client, lisibles par tous les clients qui contribuent.
create table benchmark.peer_stat (
  kpi_code       text not null,
  period         text not null,
  dimension      text not null,
  sector         text not null,                -- '*' = tous secteurs
  headcount_band text not null,                -- '*' = toutes tailles
  companies      int not null check (companies >= 5),
  p25 numeric, median numeric, p75 numeric, mean numeric,
  computed_at    timestamptz not null default now(),
  primary key (kpi_code, period, dimension, sector, headcount_band)
);
grant usage on schema benchmark to vela_app;
grant select on benchmark.peer_stat to vela_app;
grant select, insert, update, delete on benchmark.peer_stat to vela_benchmark;

-- Calcul des pairs, appelé chaque nuit par le job (rôle vela_benchmark).
-- security definer : s'exécute avec les droits du propriétaire de la migration ; ne renvoie qu'un compte.
create or replace function benchmark.refresh_peer_stats(p_period text) returns int
language plpgsql security definer set search_path = benchmark, vela, pg_temp as $$
declare n int;
begin
  delete from benchmark.peer_stat where period = p_period;
  with c as (
    select c.*, t.sector, t.headcount_band
    from benchmark.contribution c join vela.tenant t on t.id = c.tenant_id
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
grant execute on function benchmark.refresh_peer_stats(text) to vela_benchmark;

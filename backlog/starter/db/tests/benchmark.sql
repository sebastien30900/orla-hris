-- Cross-tenant benchmark tests: 5-company threshold, opt-in, contribution isolation.
reset role;
-- 6 SaaS tenants 200-499 (1 of them without opt-in) and 4 Manufacturing tenants 200-499.
insert into orla.tenant(id, slug, name, sector, headcount_band, benchmark_opt_in)
select seed.sid('bench:saas:' || i), 'saas-' || i, 'SaaS ' || i, 'software', '200-499', i <> 6 from generate_series(1, 6) i
union all
select seed.sid('bench:ind:' || i), 'ind-' || i, 'Manufacturing ' || i, 'manufacturing', '200-499', true from generate_series(1, 4) i;

-- Each tenant writes ITS OWN contribution under RLS, as orla_app.
create temp table bench_t as select id, slug::text from orla.tenant where slug like 'saas-%' or slug like 'ind-%';
grant select on bench_t to orla_app;
set role orla_app;
do $$ declare t record; begin
  for t in select id, slug from bench_t loop
    perform set_config('orla.tenant_id', t.id::text, false);
    insert into benchmark.contribution(kpi_code, period, value, population)
    values ('turnover_rate', '2026-11', 10 + right(t.slug, 1)::int, 250);
  end loop;
end $$;

-- A tenant only sees its own contribution.
select set_config('orla.tenant_id', seed.sid('bench:saas:1')::text, false);
do $$ begin
  assert (select count(*) from benchmark.contribution) = 1, 'contribution isolation';
end $$;

-- orla_app cannot run the aggregation.
do $$ begin
  begin perform benchmark.refresh_peer_stats('2026-11'); raise exception 'unauthorized call accepted';
  exception when insufficient_privilege then null; end;
end $$;

-- The aggregation job computes the peers.
reset role;
set role orla_benchmark;
select benchmark.refresh_peer_stats('2026-11');
reset role;

set role orla_app;
do $$ begin
  -- SaaS: 5 companies with opt-in, published.
  assert (select companies from benchmark.peer_stat where kpi_code = 'turnover_rate' and sector = 'software' and headcount_band = '200-499') = 5, 'SaaS published with 5';
  -- Manufacturing: only 4 companies, nothing published for this sector.
  assert not exists (select 1 from benchmark.peer_stat where sector = 'manufacturing'), '5-company threshold';
  -- All companies from 200 to 499: 9.
  assert (select companies from benchmark.peer_stat where sector = '*' and headcount_band = '200-499') = 9, 'band across all sectors';
end $$;

-- Finest level first, then a stated widening when there are not enough companies.
select set_config('orla.tenant_id', seed.sid('bench:saas:1')::text, false);
do $$ begin
  assert (select level from benchmark.peers('turnover_rate', '2026-11')) = 'sector_and_size', 'SaaS compared at the finest level';
end $$;
select set_config('orla.tenant_id', seed.sid('bench:ind:1')::text, false);
do $$ begin
  assert (select level from benchmark.peers('turnover_rate', '2026-11')) = 'size', 'manufacturing widened to its size band';
  assert (select companies from benchmark.peers('turnover_rate', '2026-11')) = 9, 'widened comparison counts 9 companies';
end $$;
-- A tenant without the benchmark sees no peers.
select set_config('orla.tenant_id', seed.sid('bench:saas:6')::text, false);
do $$ begin
  assert not exists (select 1 from benchmark.peers('turnover_rate', '2026-11')), 'no peers without opt-in';
end $$;
-- Raw numbers cannot be contributed.
do $$ begin
  begin
    insert into benchmark.contribution(kpi_code, period, value, population) values ('headcount', '2026-11', 250, 250);
    raise exception 'raw headcount accepted';
  exception when foreign_key_violation then null; end;
end $$;
reset role;
select 'OK: cross-tenant benchmark' as result;

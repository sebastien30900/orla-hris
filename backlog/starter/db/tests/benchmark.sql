-- Tests du benchmark inter clients : seuil de 5 entreprises, opt in, isolation des contributions.
reset role;
-- 6 clients SaaS 200-499 (dont 1 sans opt in) et 4 clients Industrie 200-499.
insert into vela.tenant(id, slug, name, sector, headcount_band, benchmark_opt_in)
select seed.sid('bench:saas:' || i), 'saas-' || i, 'SaaS ' || i, 'software', '200-499', i <> 6 from generate_series(1, 6) i
union all
select seed.sid('bench:ind:' || i), 'ind-' || i, 'Industrie ' || i, 'manufacturing', '200-499', true from generate_series(1, 4) i;

-- Chaque client écrit SA contribution sous RLS, en tant que vela_app.
create temp table bench_t as select id, slug::text from vela.tenant where slug like 'saas-%' or slug like 'ind-%';
grant select on bench_t to vela_app;
set role vela_app;
do $$ declare t record; begin
  for t in select id, slug from bench_t loop
    perform set_config('vela.tenant_id', t.id::text, false);
    insert into benchmark.contribution(kpi_code, period, value, population)
    values ('turnover_rate', '2026-11', 10 + right(t.slug, 1)::int, 250);
  end loop;
end $$;

-- Un client ne voit que sa propre contribution.
select set_config('vela.tenant_id', seed.sid('bench:saas:1')::text, false);
do $$ begin
  assert (select count(*) from benchmark.contribution) = 1, 'isolation des contributions';
end $$;

-- vela_app ne peut pas lancer l'agrégation.
do $$ begin
  begin perform benchmark.refresh_peer_stats('2026-11'); raise exception 'appel non autorisé accepté';
  exception when insufficient_privilege then null; end;
end $$;

-- Le job d'agrégation calcule les pairs.
reset role;
set role vela_benchmark;
select benchmark.refresh_peer_stats('2026-11');
reset role;

set role vela_app;
do $$ begin
  -- SaaS : 5 entreprises avec opt in, publié.
  assert (select companies from benchmark.peer_stat where kpi_code = 'turnover_rate' and sector = 'software' and headcount_band = '200-499') = 5, 'SaaS publié avec 5';
  -- Industrie : 4 entreprises seulement, rien de publié pour ce secteur.
  assert not exists (select 1 from benchmark.peer_stat where sector = 'manufacturing'), 'seuil de 5 entreprises';
  -- Toutes entreprises de 200 à 499 : 9.
  assert (select companies from benchmark.peer_stat where sector = '*' and headcount_band = '200-499') = 9, 'tranche toutes branches';
end $$;
reset role;
select 'OK : benchmark inter clients' as result;

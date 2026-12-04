-- Toggleable feature tests: option off by default, enablement by the tenant,
-- per-role restriction, progressive rollout of a technical feature flag.
reset role;
insert into vela.feature(code, kind, module, title, description, default_enabled, rollout_percent) values
  ('reporting.benchmark', 'option', 'reporting', '{"en":"Peer benchmark"}', '{"en":"Compare KPIs"}', false, 0),
  ('home.new_layout', 'release', 'home', '{"en":"New home"}', '{"en":"New home layout"}', false, 100),
  ('absences.ai_check', 'release', 'absences', '{"en":"AI check"}', '{"en":"..."}', false, 0);

select set_config('vela.tenant_id', seed.sid('tenant:orfeo')::text, false);
set role vela_app;
do $$ begin
  assert not vela.feature_enabled('reporting.benchmark'), 'option off by default';
  assert vela.feature_enabled('home.new_layout'), 'release open to 100 %';
  assert not vela.feature_enabled('absences.ai_check'), 'release at 0 %';
  assert not vela.feature_enabled('unknown'), 'unknown code = disabled';
end $$;

-- The HRIS Admin enables the benchmark for the HRBP role only.
insert into vela.tenant_feature(feature_code, enabled, role_ids) values ('reporting.benchmark', true, array[seed.sid('role:hrbp')]);
do $$ begin
  assert vela.feature_enabled('reporting.benchmark', array[seed.sid('role:hrbp')]), 'enabled for HRBP';
  assert not vela.feature_enabled('reporting.benchmark', array[seed.sid('role:other')]), 'not for another role';
end $$;

-- Another tenant does not see Orféo's choice.
select set_config('vela.tenant_id', gen_random_uuid()::text, false);
do $$ begin
  assert not vela.feature_enabled('reporting.benchmark', array[seed.sid('role:hrbp')]), 'choice isolated per tenant';
end $$;
reset role;
select 'OK: toggleable features' as result;

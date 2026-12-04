-- Tests des fonctionnalités activables : option désactivée par défaut, activation par le client,
-- restriction par rôle, déploiement progressif d'un interrupteur technique.
reset role;
insert into vela.feature(code, kind, module, title, description, default_enabled, rollout_percent) values
  ('reporting.benchmark', 'option', 'reporting', '{"en":"Peer benchmark"}', '{"en":"Compare KPIs"}', false, 0),
  ('home.new_layout', 'release', 'home', '{"en":"New home"}', '{"en":"New home layout"}', false, 100),
  ('absences.ai_check', 'release', 'absences', '{"en":"AI check"}', '{"en":"..."}', false, 0);

select set_config('vela.tenant_id', seed.sid('tenant:orfeo')::text, false);
set role vela_app;
do $$ begin
  assert not vela.feature_enabled('reporting.benchmark'), 'option désactivée par défaut';
  assert vela.feature_enabled('home.new_layout'), 'release ouverte à 100 %';
  assert not vela.feature_enabled('absences.ai_check'), 'release à 0 %';
  assert not vela.feature_enabled('inconnue'), 'code inconnu = désactivé';
end $$;

-- L'Admin HRIS active le benchmark pour le rôle HRBP seulement.
insert into vela.tenant_feature(feature_code, enabled, role_ids) values ('reporting.benchmark', true, array[seed.sid('role:hrbp')]);
do $$ begin
  assert vela.feature_enabled('reporting.benchmark', array[seed.sid('role:hrbp')]), 'activée pour HRBP';
  assert not vela.feature_enabled('reporting.benchmark', array[seed.sid('role:other')]), 'pas pour un autre rôle';
end $$;

-- Un autre client ne voit pas le choix d'Orféo.
select set_config('vela.tenant_id', gen_random_uuid()::text, false);
do $$ begin
  assert not vela.feature_enabled('reporting.benchmark', array[seed.sid('role:hrbp')]), 'choix isolé par client';
end $$;
reset role;
select 'OK : fonctionnalités activables' as result;

-- Tests SQL du socle (psql -v ON_ERROR_STOP=1). Chaque assert lève une exception si faux.
select set_config('vela.tenant_id', seed.sid('tenant:orfeo')::text, false);
set role vela_app;

do $$ begin
  -- 1. Organigramme au 4 déc. 2026 : pm-2 vacante avec arrivée de Leïla le 4 janv. 2027, pm-3 à recruter.
  assert (select is_vacant and future_start = '2027-01-04' from vela.org_chart('2026-12-04') where position_id = seed.sid('pos:pm-2')), 'arrivée future visible';
  assert (select to_be_recruited and is_vacant from vela.org_chart('2026-12-04') where position_id = seed.sid('pos:pm-3')), 'position TBR visible';
  assert (select count(*) from vela.org_chart('2025-12-31')) = 4, 'pm-2 et pm-3 n''existaient pas fin 2025';

  -- 2. Le manager se déduit de la position parente.
  assert vela.manager_of(seed.sid('emp:hugo'), '2026-12-04') = seed.sid('person:marc'), 'manager de Hugo = Marc';

  -- 3. Prorata 2026 sur deux salaires : 48 000 x 90/365 + 52 000 x 275/365.
  assert vela.prorata(seed.sid('emp:hugo'), 'BASE', '2026-01-01', '2026-12-31') = round(48000*90/365.0 + 52000*275/365.0, 2), 'prorata';

  -- 4. Sécurité : Inès (HRBP sur la ligne Produit) voit Marc et Hugo, pas Thomas.
  assert (select count(*) from vela.visible_people(seed.sid('person:ines'), 'people.read', '2026-12-04')
          where person_id in (seed.sid('person:marc'), seed.sid('person:hugo'))) = 2, 'HRBP voit sa ligne';
  assert not exists (select 1 from vela.visible_people(seed.sid('person:ines'), 'people.read', '2026-12-04')
                     where person_id = seed.sid('person:thomas')), 'HRBP ne voit pas le CEO';
  assert not exists (select 1 from vela.visible_people(seed.sid('person:ines'), 'compensation.read', '2026-12-04')), 'pas de droit rému';
end $$;

-- 5. Chevauchement de versions interdit.
do $$ begin
  begin
    insert into vela.assignment_version(employment_id, position_id, valid_from)
    values (seed.sid('emp:hugo'), seed.sid('pos:pm-3'), '2026-06-01');
    raise exception 'chevauchement accepté à tort';
  exception when exclusion_violation then null;
  end;
end $$;

-- 6. Isolation des tenants : un autre tenant ne voit rien.
select set_config('vela.tenant_id', gen_random_uuid()::text, false);
do $$ begin
  assert (select count(*) from vela.person) = 0, 'RLS tenant';
  assert (select count(*) from vela.tenant) = 0, 'les autres clients sont invisibles';
end $$;

-- 7. Audit : chaque écriture est journalisée avec l'acteur.
reset role;
select set_config('vela.tenant_id', seed.sid('tenant:orfeo')::text, false);
do $$ begin
  assert (select count(*) from vela.audit_log where entity = 'position_version') = 6, 'audit des positions';
end $$;
select 'OK : tous les tests du socle passent' as result;

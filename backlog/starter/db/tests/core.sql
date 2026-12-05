-- SQL tests for the foundation (psql -v ON_ERROR_STOP=1). Each assert raises an exception if false.
select set_config('orla.tenant_id', seed.sid('tenant:orfeo')::text, false);
set role orla_app;

do $$ begin
  -- 1. Org chart on Dec 4, 2026: pm-2 vacant with Leïla arriving on Jan 4, 2027, pm-3 to be recruited.
  assert (select is_vacant and future_start = '2027-01-04' from orla.org_chart('2026-12-04') where position_id = seed.sid('pos:pm-2')), 'future arrival visible';
  assert (select to_be_recruited and is_vacant from orla.org_chart('2026-12-04') where position_id = seed.sid('pos:pm-3')), 'TBR position visible';
  assert (select count(*) from orla.org_chart('2025-12-31')) = 4, 'pm-2 and pm-3 did not exist at the end of 2025';

  -- 2. The manager is derived from the parent position.
  assert orla.manager_of(seed.sid('emp:hugo'), '2026-12-04') = seed.sid('person:marc'), 'Hugo''s manager = Marc';

  -- 3. 2026 pro rata over two salaries: 48,000 x 90/365 + 52,000 x 275/365.
  assert orla.prorata(seed.sid('emp:hugo'), 'BASE', '2026-01-01', '2026-12-31') = round(48000*90/365.0 + 52000*275/365.0, 2), 'pro rata';

  -- 4. Security: Inès (HRBP on the Product line) sees Marc and Hugo, not Thomas.
  assert (select count(*) from orla.visible_people(seed.sid('person:ines'), 'people.read', '2026-12-04')
          where person_id in (seed.sid('person:marc'), seed.sid('person:hugo'))) = 2, 'HRBP sees their line';
  assert not exists (select 1 from orla.visible_people(seed.sid('person:ines'), 'people.read', '2026-12-04')
                     where person_id = seed.sid('person:thomas')), 'HRBP does not see the CEO';
  assert not exists (select 1 from orla.visible_people(seed.sid('person:ines'), 'compensation.read', '2026-12-04')), 'no compensation permission';
end $$;

-- 5. Overlapping versions are forbidden.
do $$ begin
  begin
    insert into orla.assignment_version(employment_id, position_id, valid_from)
    values (seed.sid('emp:hugo'), seed.sid('pos:pm-3'), '2026-06-01');
    raise exception 'overlap wrongly accepted';
  exception when exclusion_violation then null;
  end;
end $$;

-- 6. Tenant isolation: another tenant sees nothing.
select set_config('orla.tenant_id', gen_random_uuid()::text, false);
do $$ begin
  assert (select count(*) from orla.person) = 0, 'RLS tenant';
  assert (select count(*) from orla.tenant) = 0, 'other tenants are invisible';
end $$;

-- 7. Audit: every write is logged with the actor.
reset role;
select set_config('orla.tenant_id', seed.sid('tenant:orfeo')::text, false);
do $$ begin
  assert (select count(*) from orla.audit_log where entity = 'position_version') = 6, 'position audit';
end $$;
select 'OK: all foundation tests pass' as result;

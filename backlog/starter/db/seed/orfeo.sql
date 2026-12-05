-- Fictitious Orféo data for development and tests (no real data).
-- Deterministic, readable identifiers: sid('pos:ceo') always returns the same uuid.
create schema if not exists seed;
create or replace function seed.sid(k text) returns uuid language sql immutable as $$ select md5(k)::uuid $$;
grant usage on schema seed to orla_app;
grant execute on all functions in schema seed to orla_app;

insert into orla.tenant(id, slug, name, settings) values
  (seed.sid('tenant:orfeo'), 'orfeo', 'Orféo', '{"ceoApprovalMinGradeLevel": 12}');

select set_config('orla.tenant_id', seed.sid('tenant:orfeo')::text, false);
select set_config('orla.actor_type', 'system', false);

insert into orla.legal_entity(id, code, name, country_code, currency) values
  (seed.sid('le:fr'), 'ORF-FR', 'Orféo SAS', 'FR', 'EUR'),
  (seed.sid('le:uk'), 'ORF-UK', 'Orfeo Ltd', 'GB', 'GBP');

insert into orla.org_unit(id, code) values
  (seed.sid('ou:orfeo'), 'ORFEO'), (seed.sid('ou:product'), 'PRODUCT'), (seed.sid('ou:people'), 'PEOPLE');
insert into orla.org_unit_version(org_unit_id, valid_from, name, kind, parent_id) values
  (seed.sid('ou:orfeo'),   '2020-01-01', 'Orféo',   'company',    null),
  (seed.sid('ou:product'), '2020-01-01', 'Product', 'department', seed.sid('ou:orfeo')),
  (seed.sid('ou:people'),  '2020-01-01', 'People',  'department', seed.sid('ou:orfeo'));

insert into orla.grade(id, code, level) values
  (seed.sid('grade:G08'), 'G08', 8), (seed.sid('grade:G10'), 'G10', 10), (seed.sid('grade:G14'), 'G14', 14);

insert into orla.position(id, code) values
  (seed.sid('pos:ceo'), 'POS-0001'), (seed.sid('pos:head-product'), 'POS-0010'),
  (seed.sid('pos:pm-1'), 'POS-0011'), (seed.sid('pos:pm-2'), 'POS-0012'),
  (seed.sid('pos:pm-3'), 'POS-0013'), (seed.sid('pos:hrbp-product'), 'POS-0050');

insert into orla.position_version(position_id, valid_from, title, org_unit_id, legal_entity_id, grade_id,
                                  parent_position_id, is_leadership, to_be_recruited, hrbp_position_id) values
  (seed.sid('pos:ceo'), '2020-01-01', '{"en":"CEO","fr":"CEO"}', seed.sid('ou:orfeo'), seed.sid('le:fr'), seed.sid('grade:G14'), null, true, false, null),
  (seed.sid('pos:head-product'), '2020-01-01', '{"en":"Head of Product","fr":"Head of Product"}', seed.sid('ou:product'), seed.sid('le:fr'), seed.sid('grade:G14'), seed.sid('pos:ceo'), true, false, seed.sid('pos:hrbp-product')),
  (seed.sid('pos:pm-1'), '2023-01-01', '{"en":"Product manager","fr":"Chef de produit"}', seed.sid('ou:product'), seed.sid('le:fr'), seed.sid('grade:G10'), seed.sid('pos:head-product'), false, false, seed.sid('pos:hrbp-product')),
  (seed.sid('pos:pm-2'), '2026-01-01', '{"en":"Product manager","fr":"Cheffe de produit"}', seed.sid('ou:product'), seed.sid('le:fr'), seed.sid('grade:G10'), seed.sid('pos:head-product'), false, false, seed.sid('pos:hrbp-product')),
  (seed.sid('pos:pm-3'), '2026-06-01', '{"en":"Product manager","fr":"Chef de produit"}', seed.sid('ou:product'), seed.sid('le:fr'), seed.sid('grade:G10'), seed.sid('pos:head-product'), false, true, seed.sid('pos:hrbp-product')),
  (seed.sid('pos:hrbp-product'), '2020-01-01', '{"en":"HR Business Partner","fr":"HRBP Produit et Tech"}', seed.sid('ou:people'), seed.sid('le:fr'), seed.sid('grade:G10'), seed.sid('pos:ceo'), false, false, null);

insert into orla.person(id, given_name, family_name, work_email) values
  (seed.sid('person:thomas'), 'Thomas', 'Bernard', 'thomas.bernard@orfeo.example'),
  (seed.sid('person:marc'),   'Marc',   'Dubois',  'marc.dubois@orfeo.example'),
  (seed.sid('person:hugo'),   'Hugo',   'Martin',  'hugo.martin@orfeo.example'),
  (seed.sid('person:leila'),  'Leïla',  'Karimi',  'leila.karimi@orfeo.example'),
  (seed.sid('person:ines'),   'Inès',   'Haddad',  'ines.haddad@orfeo.example');

insert into orla.employment(id, person_id, legal_entity_id, employee_number, hire_date) values
  (seed.sid('emp:thomas'), seed.sid('person:thomas'), seed.sid('le:fr'), 'FR0001', '2020-01-01'),
  (seed.sid('emp:marc'),   seed.sid('person:marc'),   seed.sid('le:fr'), 'FR0010', '2021-12-06'),
  (seed.sid('emp:hugo'),   seed.sid('person:hugo'),   seed.sid('le:fr'), 'FR0042', '2023-12-04'),
  (seed.sid('emp:leila'),  seed.sid('person:leila'),  seed.sid('le:fr'), 'FR0341', '2027-01-04'),
  (seed.sid('emp:ines'),   seed.sid('person:ines'),   seed.sid('le:fr'), 'FR0007', '2021-03-01');

insert into orla.assignment_version(employment_id, position_id, valid_from) values
  (seed.sid('emp:thomas'), seed.sid('pos:ceo'),           '2020-01-01'),
  (seed.sid('emp:marc'),   seed.sid('pos:head-product'),  '2021-12-06'),
  (seed.sid('emp:hugo'),   seed.sid('pos:pm-1'),          '2023-12-04'),
  (seed.sid('emp:leila'),  seed.sid('pos:pm-2'),          '2027-01-04'),
  (seed.sid('emp:ines'),   seed.sid('pos:hrbp-product'),  '2021-03-01');

-- Hugo: 48,000 then 52,000 from April 1, 2026 (annual review).
insert into orla.compensation_version(employment_id, component, amount, currency, valid_from, valid_to) values
  (seed.sid('emp:hugo'), 'BASE', 48000, 'EUR', '2023-12-04', '2026-04-01'),
  (seed.sid('emp:hugo'), 'BASE', 52000, 'EUR', '2026-04-01', 'infinity');

-- HRBP role granted to Inès's POSITION, scope = the Head of Product's line.
insert into orla.role(id, name) values (seed.sid('role:hrbp'), '{"en":"HR Business Partner","fr":"HRBP"}');
insert into orla.role_permission(role_id, permission) values
  (seed.sid('role:hrbp'), 'people'), (seed.sid('role:hrbp'), 'positions'), (seed.sid('role:hrbp'), 'performance');
insert into orla.role_grant(id, role_id, holder_position_id, valid_from) values
  (seed.sid('grant:hrbp-product'), seed.sid('role:hrbp'), seed.sid('pos:hrbp-product'), '2026-01-01');
insert into orla.grant_scope(role_grant_id, kind, root_position_id) values
  (seed.sid('grant:hrbp-product'), 'position_hierarchy', seed.sid('pos:head-product'));

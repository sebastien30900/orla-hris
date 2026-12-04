-- Vela, migration 0004: roles, permissions and scopes carried by the position.
-- Three layers: 1) role = set of permissions; 2) scope attached to the incumbent's position
-- (the position's hierarchy by default, or org units, or legal entities);
-- 3) per-person, per-module exceptions (grant or revoke), effective-dated.
-- If Inès leaves her HRBP position, her replacement inherits everything without re-entry.

create table vela.role (
  id          uuid primary key default gen_random_uuid(),
  tenant_id   uuid not null default vela.current_tenant(),
  name        jsonb not null,               -- free-form name, translated
  description text,
  created_by_assistant boolean not null default false,
  unique (tenant_id, name)
);

-- Permissions come from a catalog in code: module.action[.subset]
-- e.g. people.read, people.personal.read, compensation.read, positions.write, absences.approve
create table vela.role_permission (
  tenant_id  uuid not null default vela.current_tenant(),
  role_id    uuid not null references vela.role(id) on delete cascade,
  permission text not null,
  primary key (role_id, permission)
);

-- Role grant: to a position (normal case) or to a person (named exception).
create table vela.role_grant (
  id                 uuid primary key default gen_random_uuid(),
  tenant_id          uuid not null default vela.current_tenant(),
  role_id            uuid not null references vela.role(id) on delete cascade,
  holder_position_id uuid references vela.position(id),
  holder_person_id   uuid references vela.person(id),
  valid_from         date not null default current_date,
  valid_to           date not null default 'infinity',
  check ((holder_position_id is null) <> (holder_person_id is null))
);

-- Scope of a grant. Several rows = union.
create table vela.grant_scope (
  id                uuid primary key default gen_random_uuid(),
  tenant_id         uuid not null default vela.current_tenant(),
  role_grant_id     uuid not null references vela.role_grant(id) on delete cascade,
  kind              text not null check (kind in ('self','own_hierarchy','position_hierarchy','org_units','legal_entities','all')),
  root_position_id  uuid references vela.position(id),     -- for position_hierarchy (HRBP on the CEO's line...)
  max_depth         int,                                   -- N-n depth filter, null = the whole line
  org_unit_ids      uuid[],
  legal_entity_ids  uuid[],
  include_sub_units boolean not null default true
);

-- Per-person, per-module exceptions: "Camille sees Product compensation", "Hugo does not see X's performance".
create table vela.access_exception (
  id                uuid primary key default gen_random_uuid(),
  tenant_id         uuid not null default vela.current_tenant(),
  holder_person_id  uuid not null references vela.person(id),
  module            text not null,          -- people.personal, compensation, performance...
  effect            text not null check (effect in ('allow','deny')),
  target_person_id  uuid references vela.person(id),       -- null = the grant's whole scope
  valid_from        date not null default current_date,
  valid_to          date not null default 'infinity',
  reason            text not null
);

-- Positions below a root position as of a date, with depth (for the N-n filter in reports).
create or replace function vela.positions_below(root uuid, at date, max_depth int default null)
returns table (position_id uuid, depth int) language sql stable as $$
  with recursive tree as (
    select pv.position_id, 1 as depth
    from vela.position_version pv
    where pv.parent_position_id = root and pv.valid_from <= at and at < pv.valid_to
    union all
    select pv.position_id, tree.depth + 1
    from tree join vela.position_version pv
      on pv.parent_position_id = tree.position_id and pv.valid_from <= at and at < pv.valid_to
    where tree.depth < coalesce(max_depth, 50)
  )
  select * from tree
$$;

-- People visible to a user for a given permission, as of a date.
-- This is THE security function: the API, reporting and the AI assistant all go through it.
create or replace function vela.visible_people(viewer uuid, perm text, at date default current_date)
returns table (person_id uuid) language sql stable as $$
  with viewer_positions as (
    select a.position_id
    from vela.employment e
    join vela.assignment_version a on a.employment_id = e.id and a.valid_from <= at and at < a.valid_to
    where e.person_id = viewer
  ),
  grants as (
    select g.* from vela.role_grant g
    join vela.role_permission rp on rp.role_id = g.role_id
      and (rp.permission = perm or perm like rp.permission || '.%')
    where g.valid_from <= at and at < g.valid_to
      and (g.holder_person_id = viewer or g.holder_position_id in (select position_id from viewer_positions))
  ),
  scoped_positions as (
    -- hierarchy of the incumbent's position (default)
    select b.position_id from grants g join vela.grant_scope s on s.role_grant_id = g.id
      cross join lateral vela.positions_below(coalesce(g.holder_position_id,
          (select position_id from viewer_positions limit 1)), at, s.max_depth) b
      where s.kind = 'own_hierarchy'
    union
    -- hierarchy of another position (HRBP attached to a director's line)
    select s.root_position_id from grants g join vela.grant_scope s on s.role_grant_id = g.id
      where s.kind = 'position_hierarchy'
    union
    select b.position_id from grants g join vela.grant_scope s on s.role_grant_id = g.id
      cross join lateral vela.positions_below(s.root_position_id, at, s.max_depth) b
      where s.kind = 'position_hierarchy'
    union
    -- org units or legal entities
    select pv.position_id from grants g join vela.grant_scope s on s.role_grant_id = g.id
      join vela.position_version pv on pv.valid_from <= at and at < pv.valid_to
      where (s.kind = 'org_units' and pv.org_unit_id = any(s.org_unit_ids))
         or (s.kind = 'legal_entities' and pv.legal_entity_id = any(s.legal_entity_ids))
         or s.kind = 'all'
  ),
  by_scope as (
    select e.person_id
    from vela.assignment_version a
    join vela.employment e on e.id = a.employment_id
    where a.valid_from <= at and at < a.valid_to
      and a.position_id in (select position_id from scoped_positions)
    union
    select viewer from grants g join vela.grant_scope s on s.role_grant_id = g.id where s.kind = 'self'
  ),
  allowed as (
    select person_id from by_scope
    union
    select x.target_person_id from vela.access_exception x
      where x.holder_person_id = viewer and x.effect = 'allow' and x.target_person_id is not null
        and (perm = x.module or perm like x.module || '.%') and x.valid_from <= at and at < x.valid_to
  )
  select person_id from allowed
  where person_id not in (
    select x.target_person_id from vela.access_exception x
    where x.holder_person_id = viewer and x.effect = 'deny' and x.target_person_id is not null
      and (perm = x.module or perm like x.module || '.%') and x.valid_from <= at and at < x.valid_to
  )
  and not exists (  -- full revocation of a module for this person
    select 1 from vela.access_exception x
    where x.holder_person_id = viewer and x.effect = 'deny' and x.target_person_id is null
      and (perm = x.module or perm like x.module || '.%') and x.valid_from <= at and at < x.valid_to
  )
$$;

call vela.secure_tables();

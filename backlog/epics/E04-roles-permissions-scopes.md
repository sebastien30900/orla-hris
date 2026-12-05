# E04 Permissions, roles and scopes

Release: R0 and R1. Goal: the most fine-grained security on the market, yet the simplest to administer, because it is carried by the position and can be managed in conversation. Migrations: starter/db/migrations/0004_security.sql.

### ORLA-0401 Permission catalog per module
Priority: P0 · Release: R0 · Estimate: 3 d · Depends on: ORLA-0203

As a developer, I want a single, typed catalog of permissions, so that every route, screen and assistant tool refers to it.

Acceptance criteria
- Permissions in the module.action[.subset] format, translated labels, description for the assistant.
- A short permission covers its subsets (people covers people.personal.read).
- A test fails if a route uses a permission missing from the catalog.

Starter code
```ts
// packages/contracts/src/permissions.ts
export const PERMISSIONS = {
  'people.read':            { en: 'See people in scope', fr: 'Voir les personnes du périmètre' },
  'people.personal.read':   { en: 'See personal data', fr: 'Voir les données personnelles' },
  'people.job.write':       { en: 'Change job and position', fr: 'Modifier poste et position' },
  'compensation.read':      { en: 'See compensation', fr: 'Voir la rémunération' },
  'positions.write':        { en: 'Create and change positions', fr: 'Créer et modifier les positions' },
  'absences.approve':       { en: 'Approve absences', fr: 'Valider les absences' },
} as const;
export type Permission = keyof typeof PERMISSIONS;
```

Dev tips
- The catalog is the source of the labels on the Roles and access screen and of the descriptions given to the AI.

### ORLA-0402 Roles and grants to the position
Priority: P0 · Release: R1 · Estimate: 5 d · Depends on: ORLA-0401, ORLA-0701

As an HRIS Admin, I want to create freely named roles and grant them to positions, so that Inès's replacement inherits her permissions without re-entry.

Acceptance criteria
- CRUD for roles and their permissions (per whole module or fine-grained permissions).
- Grant to a position, or to a person as an exception, effective-dated.
- "Who has this role" screen that resolves positions into people at a given date.

Starter code
```sql
insert into orla.role_grant(role_id, holder_position_id, valid_from)
values (:hrbp_role, :ines_position, '2026-12-01');
-- the position holder changes? nothing to do: orla.visible_people() resolves at the given date.
```

Dev tips
- Default roles created at provisioning (Employee, Manager, HRBP, CHRO, Recruiter, HRIS Admin, CEO), editable.
- The Manager role is implicit: every position that has child positions carries it, with the own_hierarchy scope.

### ORLA-0403 Scopes: hierarchy, organization, entities, depth N-n
Priority: P0 · Release: R1 · Estimate: 8 d · Depends on: ORLA-0402

As an HRBP, I want to see exactly the population of my line (that of the Head of Product), and as a manager that of my team down to the level I choose.

Acceptance criteria
- Scope types: self, own_hierarchy, position_hierarchy, org_units (with sub-units), legal_entities, all; union of several lines.
- max_depth provides the N-1, N-2... filter used by reports.
- orla.visible_people(viewer, permission, date) used by all lists, the API and the assistant; regression tests on the Orféo seed.

Starter code
```sql
-- starter/db/tests/core.sql, case 4
assert (select count(*) from orla.visible_people(seed.sid('person:ines'), 'people.read', '2026-12-04')
        where person_id in (seed.sid('person:marc'), seed.sid('person:hugo'))) = 2;
```

Dev tips
- Every new list endpoint joins visible_people; a review rule and a generic test check it.
- Measure the function on 5,000 employees and 50 roles; beyond that, see ORLA-0407.

### ORLA-0404 Exceptions per person and per module
Priority: P0 · Release: R1 · Estimate: 4 d · Depends on: ORLA-0403

As a CHRO, I want to give a person one-off access (or remove it) on a module or on a specific person, with a reason and an end date.

Acceptance criteria
- Grant or removal, on one target or the whole scope, dated and with a reason; visible on the screen of the person who benefits from it.
- Removal always wins over grant.

Starter code
```sql
insert into orla.access_exception(holder_person_id, module, effect, target_person_id, valid_to, reason)
values (:hugo, 'performance', 'deny', :lea, 'infinity', 'Declared conflict of interest');
```

Dev tips
- Monthly reminder to the HRIS Admin of exceptions with no end date.

### ORLA-0405 Field filtering based on permissions
Priority: P0 · Release: R1 · Estimate: 5 d · Depends on: ORLA-0403

As a manager, I see the job and time off of my team but not their salary or address, unless I have an explicit permission.

Acceptance criteria
- Each response field belongs to a group (job, personal, compensation, performance) tied to a permission.
- Unauthorized fields are absent from the response (not null, absent), including for the assistant.
- Fixed rules: compensation never by default for a manager, no aggregate under 5 people, nothing salary-related under 10.

Starter code
```ts
const FIELD_GROUPS = { birthDate: 'people.personal.read', address: 'people.personal.read',
                       baseSalary: 'compensation.read', rating: 'performance.read' } as const;
export function redact<T extends object>(row: T, allowed: (perm: string) => boolean): Partial<T> {
  return Object.fromEntries(Object.entries(row).filter(([k]) =>
    !(k in FIELD_GROUPS) || allowed(FIELD_GROUPS[k as keyof typeof FIELD_GROUPS]))) as Partial<T>;
}
```

Dev tips
- Compute the user's permissions on the target person once per request (per-request cache).

### ORLA-0406 Managing permissions in conversation
Priority: P1 · Release: R1 · Estimate: 5 d · Depends on: ORLA-0402, ORLA-1102

As an HRIS Admin, I say "Camille Laurent needs the compensation permission", Orla asks me the relevant questions then adds her to an existing role or creates one, after confirmation.

Acceptance criteria
- Orla asks read or write, on which scope, until when.
- It looks for an existing role that matches exactly, otherwise proposes a new named role, with the impact ("Camille will see 42 people").
- "Inès now sees Product and Marketing" changes the scope of her position.

Starter code
```ts
// routes exposed to the assistant (config.agent): findMatchingRole, createRole, grantRole, setScope
app.post('/v1/roles/match', { schema: { operationId: 'findMatchingRole', body: z.object({
  permissions: z.array(z.string()), scope: ScopeSchema }) }, config: { agent: { tier: 'standard', mutating: false } } }, handler);
```

Dev tips
- The impact (number of visible people before and after) is a dryRun calculation with visible_people, not an AI estimate.

### ORLA-0407 Scope performance
Priority: P2 · Release: R6 · Estimate: 5 d · Depends on: ORLA-0403

As a team, I want lists to stay under 200 ms for a tenant with 10,000 employees.

Acceptance criteria
- Materialized table (viewer_position, person, permission) recomputed on events (reorg, grant, internal mobility).
- Results identical to visible_people, checked by a comparison test.

Starter code
```sql
create table orla.scope_cache (tenant_id uuid, viewer_position_id uuid, permission text, person_id uuid,
  primary key (tenant_id, viewer_position_id, permission, person_id));
```

Dev tips
- Do not optimize before measuring on a realistic generated dataset.

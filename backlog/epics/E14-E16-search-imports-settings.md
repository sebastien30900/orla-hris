# E14 Global search, E15 Data migration, E16 Configuration through dialogue

Release: R1 Core HR. These three epics are prerequisites for going live with a first customer: find things, load their data, configure without an integrator.

## E14 Global search

### VELA-1401 Search people, positions and pages
Priority: P1 · Release: R1 · Estimate: 4 d · Depends on: VELA-0403

As a user, I type three letters and find a person, a position, a department or a screen, within my scope.

Acceptance criteria
- Search tolerant to typos and accents (pg_trgm and unaccent), results filtered by visible_people.
- Keyboard shortcut on desktop, field at the top on mobile.

Starter code
```sql
create extension if not exists pg_trgm; create extension if not exists unaccent;
create index person_name_trgm on vela.person using gin ((unaccent(given_name || ' ' || family_name)) gin_trgm_ops);
```

Dev tips
- No external search engine below 50,000 employees: PostgreSQL is enough and does not duplicate the data.

## E15 Data migration and imports

### VELA-1501 Excel or CSV import assisted by Vela
Priority: P0 · Release: R1 · Estimate: 8 d · Depends on: VELA-0801, VELA-0701

As HR at a new customer, I drop in the export from my old tool or my Excel file; Vela recognizes the columns, suggests the mappings, flags anomalies and creates positions, people and contracts.

Acceptance criteria
- Column mapping suggested by the fast tier, editable, remembered for the next import.
- Full simulation before writing: number of records created, line-by-line errors, positions inferred from manager reporting lines.
- Transactional import in batches, replayable.

Starter code
```ts
const Mapping = z.record(z.string(), z.enum(['givenName','familyName','workEmail','hireDate','jobTitle','managerEmail',
  'department','grade','baseSalary','legalEntity','ignore']));
// 1. read (exceljs) 2. Mapping suggested by the AI from the headers + 5 sample rows 3. zod validation row by row 4. dryRun
```

Dev tips
- Never send the whole file to the model: the headers and an anonymized sample are enough.
- Infer positions from the (person, manager) pair: one position per person, reporting to the manager's position.

### VELA-1502 Import of effective-dated history
Priority: P1 · Release: R1 · Estimate: 5 d · Depends on: VELA-1501

As HR, I want to migrate the history (jobs and salaries for the last 3 years) so that prorations and the timeline are correct from day one.

Acceptance criteria
- File with one row per change, with an effective date; versions created in order, with a check that there are no gaps.

Starter code
```ts
rows.sort((a, b) => a.effectiveDate.localeCompare(b.effectiveDate));
for (const r of rows) await applyEffectiveChange(db, 'compensation_version', { column: 'employment_id', value: r.emp }, r.effectiveDate, r.patch);
```

Dev tips
- Mark imported events with source = 'import' to tell them apart in the audit.

### VELA-1503 Data quality checks
Priority: P1 · Release: R1 · Estimate: 4 d · Depends on: VELA-1501

As an HRIS Admin, I want a table of anomalies (salary outside the pay range, position without a grade, person who is their own manager, duplicate email) with the fix suggested by Vela.

Acceptance criteria
- Rules written in SQL, run every night and after each import, each anomaly linked to the object and to a corrective action.

Starter code
```sql
select p.position_id from vela.positions_at(current_date) p where p.grade_id is null;
select c.employment_id from vela.compensation_version c join ... where c.amount < r.min_amount; -- outside the pay range
```

Dev tips
- Anomalies also feed proactivity (E28).

## E16 Configuration through dialogue and HR policies

### VELA-1601 Prefilled country templates
Priority: P0 · Release: R1 · Estimate: 4 d · Depends on: VELA-0601

As a new customer, I want everything prefilled for my country (France, United Kingdom): time off types, public holidays, event sub-reasons, roles, workflows.

Acceptance criteria
- Templates versioned in the repository (YAML), loaded when a legal entity is created, editable afterwards.

Starter code
```yaml
# templates/countries/FR.yaml
absenceTypes:
  - { code: CP, label: { en: Paid leave, fr: Congés payés }, unit: day, accrual: { perMonth: 2.08 }, approval: manager }
  - { code: RTT, label: { en: RTT, fr: RTT }, unit: day, approval: manager }
  - { code: SICK, label: { en: Sick leave, fr: Arrêt maladie }, attachment: required, visibleTo: hr }
telework: { maxDaysPerWeek: 3 }
```

Dev tips
- Have the templates reviewed by an employment lawyer for each country before the first customer.

### VELA-1602 Conversational configuration with impact preview
Priority: P1 · Release: R1 · Estimate: 6 d · Depends on: VELA-1102, VELA-1601

As an HRIS Admin, I say "Remote work goes down to 2 days in the United Kingdom", Vela shows who is affected and the future requests that exceed the limit, then applies the change after confirmation.

Acceptance criteria
- Every setting has an API route with dryRun that computes the impact; the classic configuration screens remain available.

Starter code
```ts
app.patch('/v1/settings/telework/:country', { schema: { operationId: 'setTeleworkCap', querystring: DryRun,
  body: z.object({ maxDaysPerWeek: z.number().int().min(0).max(5) }) }, config: { agent: { tier: 'deep', mutating: true } } }, handler);
```

Dev tips
- A setting without dryRun and without a computed impact must not be exposed to the assistant.

### VELA-1603 HR policy documents
Priority: P1 · Release: R1 · Estimate: 3 d · Depends on: VELA-0601

As an HRIS Admin, I upload the policies (time off, remote work, benefits) by country; Vela uses them to answer questions and to suggest the matching configuration.

Acceptance criteria
- Document versioning, targeted countries and entities, indexing for VELA-1106.
- Vela flags discrepancies between the document and the configuration ("the policy says 2 days, the tool is set to 3").

Starter code
```ts
on('policy_document.uploaded', (e) => boss.send('policy.index', { documentId: e.entityId }));
```

Dev tips
- Discrepancy detection is a standard tier call with structured output, triggered when the document is uploaded.

### VELA-1604 Branding per entity
Priority: P2 · Release: R2 · Estimate: 2 d · Depends on: VELA-0102

As a multi-entity customer, I want a logo, a palette and a home page image per entity.

Acceptance criteria
- Color tokens per entity applied at load time, contrast checked.

Starter code
```ts
document.documentElement.style.setProperty('--brand', entity.theme.primary);
```

Dev tips
- Reject a palette that does not pass AA contrast.

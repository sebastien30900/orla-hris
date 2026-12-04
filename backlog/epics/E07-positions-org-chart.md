# E07 Positions and org chart

Release: R1 Core HR and assistant. Goal: a position is a seat; the org chart shows holders, vacant seats, jobs to recruit and future arrivals. Code: starter (positions routes, org_chart function).

### VELA-0701 Create and duplicate a position
Priority: P0 · Release: R1 · Estimate: 5 d · Depends on: VELA-0603, VELA-0303

As an HRBP, I want to create a position (title, department, grade, job profile, cost center, reporting line) or duplicate an existing one for two identical hires.

Acceptance criteria
- POST /v1/positions with dryRun (already bootstrapped), duplication into N copies with generated codes.
- Readable, stable code (POS-0421), proposed status until approved.
- By voice: "Create two product manager jobs under Marc, grade G10".

Starter code
```ts
// starter/apps/api/src/modules/positions/routes.ts: createPosition
// duplication: same body, n codes
app.post('/v1/positions/:id/duplicate', { schema: { operationId: 'duplicatePosition',
  params: z.object({ id: z.guid() }), body: z.object({ count: z.number().int().min(1).max(20), effectiveDate: IsoDate }) },
  config: { agent: { tier: 'deep', mutating: true } } }, handler);
```

Dev tips
- Generate codes with a per-tenant sequence, never with max()+1.

### VELA-0702 CHRO then CEO approval above a grade
Priority: P0 · Release: R1 · Estimate: 4 d · Depends on: VELA-0701, VELA-1001

As a CEO, I want to approve every position creation above a configurable grade, without being asked about the others.

Acceptance criteria
- Threshold in the tenant settings (ceoApprovalMinGradeLevel), CHRO then CEO flow, otherwise CHRO only.
- The position becomes active on final approval, and the position.created event is sent at that point.
- The CEO approves from their phone in one tap, with the context (estimated annual cost, budget).

Starter code
```ts
// dryRun already in place: preview.approvals = ['hr_director', 'ceo'] if grade.level >= threshold
await startWorkflow(db, { template: needsCeo ? 'position.create.ceo' : 'position.create', subject: { type: 'position', id } });
```

Dev tips
- The estimated annual cost comes from the midpoint of the grade's range for the country.

### VELA-0703 Org chart at a given date (API)
Priority: P0 · Release: R1 · Estimate: 4 d · Depends on: VELA-0302

As a third-party service or screen, I want the org chart at a given date with vacancies, jobs to recruit and future arrivals.

Acceptance criteria
- GET /v1/org-chart?asOf (already bootstrapped), root and depth filters, photos.
- Performance: 2,000 positions in under 300 ms.

Starter code
```sql
-- starter: select * from vela.org_chart('2026-12-04')
-- to add: root_position_id and max_depth parameters, reusing vela.positions_below
```

Dev tips
- The org chart is visible to all employees (structure and names); sensitive fields stay filtered by VELA-0405.

### VELA-0704 Org chart: tree on desktop, list on mobile
Priority: P0 · Release: R1 · Estimate: 8 d · Depends on: VELA-0703, VELA-0102

As an employee, I want to browse a single org chart: a real tree on a computer, an indented list on a phone, with a date picker.

Acceptance criteria
- Vacant seats, jobs to recruit and future arrivals flagged visually; clicking a photo opens the profile.
- Collapse and expand by branch, search, recenter on me; date to see the past or a planned reorganization.

Starter code
```tsx
// based on the mockup's src/OrgChart.tsx, wired to the API
const { data } = useQuery({ queryKey: ['org-chart', asOf], queryFn: () => api.GET('/v1/org-chart', { params: { query: { asOf } } }) });
const tree = useMemo(() => buildTree(data?.data?.nodes ?? []), [data]);
return isDesktop ? <OrgTree tree={tree} /> : <OrgList tree={tree} />;
```

Dev tips
- Render the tree in SVG with virtualization beyond 300 nodes; no heavy graph library.

### VELA-0705 Guided reorganization and department merger
Priority: P1 · Release: R1 · Estimate: 8 d · Depends on: VELA-0602, VELA-0303, VELA-1102

As a CHRO, I say "Merge Marketing and Branding on March 1 under Clara", Vela prepares the full reorganization and shows me the impact before applying it.

Acceptance criteria
- Three guided entry points: a manager leaving, a job being removed, a reporting line change, plus the merger.
- Computed impact: people who change manager, HRBP scopes affected, pending approvals to reassign.
- Applied in one transaction and one REORG event.

Starter code
```ts
// starter: POST /v1/positions/:id/changes?dryRun=true returns impactedPeople
const plan = await Promise.all(positions.map((p) => callOp(app, ctx, ops.changePosition,
  { params: { id: p }, body: { effectiveDate, reason: 'REORG/MERGE', changes: { orgUnitId: target } } }, true)));
```

Dev tips
- A batch endpoint /v1/reorgs that accepts a list of changes and applies them atomically avoids intermediate states.

### VELA-0706 Leadership position flag
Priority: P1 · Release: R1 · Estimate: 1 d · Depends on: VELA-0701

As HR, I want to mark a position as Leadership, visible to HR only, so that I can reuse it in compensation review, talent review and training.

Acceptance criteria
- is_leadership field (already migrated), editable with the positions.flags.write permission, filter in HR lists.

Starter code
```sql
update vela.position_version set is_leadership = true where position_id = :id and valid_from <= current_date and current_date < valid_to;
```

Dev tips
- Go through applyEffectiveChange to keep the flag's history.

# E21 Objectives, E22 Forms and performance review campaigns

Release: R4 Performance. The manager sets and tracks objectives, fills in performance reviews with Vela, and HR runs the campaigns and calibration.

## E21 Objectives

### VELA-2101 Individual objectives, progress gauge and comments
Priority: P0 · Release: R4 · Estimate: 6 d · Depends on: VELA-0802

As a manager, I set objectives for each employee, with a metric, a target and a due date; we track progress and comment.

Acceptance criteria
- Objective: title, description, metric, target and current value, weight, due date, status; update history.
- Feedback request on an objective; by voice: "Set Leïla's onboarding objective to 60%".

Starter code
```sql
create table perf.objective (id uuid primary key default gen_random_uuid(), tenant_id uuid not null default vela.current_tenant(),
  owner_person_id uuid not null, parent_objective_id uuid, title text not null, metric text, target numeric, current numeric,
  weight numeric, due_date date, visibility text not null default 'private' check (visibility in ('private','team','public')),
  cycle text not null);
```

Dev tips
- Reuse src/objectives.ts and src/pages/Objectives.tsx from the mockup.

### VELA-2102 Cascading team objectives
Priority: P1 · Release: R4 · Estimate: 5 d · Depends on: VELA-2101

As a manager, I link my team's objectives to mine and to the company's, public or private.

Acceptance criteria
- Cascade tree, computed contribution, CEO view of company priorities.

Starter code
```sql
with recursive cascade as (select id, parent_objective_id, 1 as depth from perf.objective where id = :root
  union all select o.id, o.parent_objective_id, c.depth + 1 from perf.objective o join cascade c on o.parent_objective_id = c.id)
select * from cascade;
```

Dev tips
- Visibility controlled by the visibility field in addition to the scope.

### VELA-2103 SMART check by Vela
Priority: P1 · Release: R4 · Estimate: 2 d · Depends on: VELA-2101, VELA-1101

As a manager, Vela flags an objective that is not measurable or has no due date and suggests a rewording.

Acceptance criteria
- Fast tier analysis on save, suggestion can be accepted in one click.

Starter code
```ts
const Smart = z.object({ specific: z.boolean(), measurable: z.boolean(), timeBound: z.boolean(), suggestion: z.string().optional() });
```

Dev tips
- Do not block saving, only suggest.

## E22 Forms and campaigns

### VELA-2201 Form builder
Priority: P0 · Release: R4 · Estimate: 8 d · Depends on: VELA-0102

As an HRIS Admin, I create forms (performance review, wellbeing, end of probation) with sections, questions (text, choice, rating, objectives, competencies) and rating level definitions, by describing them to Vela.

Acceptance criteria
- Versioned form schema, preview, translation; "Create a performance review with objectives, 4 competencies and a summary" generates a draft.
- Suggested averages and a precomputed overall rating, editable by the manager.

Starter code
```ts
const Question = z.discriminatedUnion('type', [
  z.object({ type: z.literal('text'), id: z.string(), label: I18n }),
  z.object({ type: z.literal('rating'), id: z.string(), label: I18n, scale: z.array(z.object({ value: z.number(), label: I18n, definition: I18n })) }),
  z.object({ type: z.literal('objectives'), id: z.string() }),
  z.object({ type: z.literal('competencies'), id: z.string(), items: z.array(I18n) }),
]);
```

Dev tips
- Reuse src/forms.ts and src/pages/FormDoc.tsx from the mockup.

### VELA-2202 Campaigns and workflows
Priority: P0 · Release: R4 · Estimate: 8 d · Depends on: VELA-2201, VELA-1001

As an HRBP, I launch a performance review campaign on my scope, by voice or on screen: population, form, steps (self-assessment, manager, meeting, signature), deadlines.

Acceptance criteria
- Filtered population (scope, seniority, country, exclusions), preview of the number of forms before launch.
- Each step creates an action item; reminders; completed forms visible in the profile.

Starter code
```ts
app.post('/v1/campaigns', { schema: { operationId: 'launchCampaign', querystring: DryRun, body: CampaignBody },
  config: { agent: { tier: 'deep', mutating: true } }, preHandler: requirePermission('campaigns.launch') }, handler);
// dryRun: { population: 87, excluded: { probation: 4, longLeave: 2 }, firstDeadline: '2027-01-31' }
```

Dev tips
- Launching a campaign is the highlight of the showcase demo: polish the confirmation card.

### VELA-2203 Fill in with Vela
Priority: P1 · Release: R4 · Estimate: 5 d · Depends on: VELA-2202, VELA-1202

As an employee or manager, I click Fill in with Vela: guided conversation, explanation of the rating scale, rewording, translation, help with feedback, then review and submit.

Acceptance criteria
- Prefill, never automatic submission; submitting moves the workflow to the next step.

Starter code
```ts
// same pipeline as VELA-1202, available by keyboard as well as by voice
```

Dev tips
- Keep a record of which AI suggestions were accepted or modified (AI Act).

### VELA-2204 HRBP and CHRO campaign view
Priority: P1 · Release: R4 · Estimate: 5 d · Depends on: VELA-2202

As an HRBP, I see the completion rate per manager, the rating distribution and the gaps between self-assessment and manager assessment.

Acceptance criteria
- Indicators that respect confidentiality thresholds, N-n filter, export.

Starter code
```sql
select manager_id, avg(abs(self_rating - manager_rating)) as gap from perf.review where campaign_id = :c group by 1 having count(*) >= 5;
```

Dev tips
- Large gaps feed the proactive alerts (E28).

### VELA-2205 Calibration
Priority: P2 · Release: R4 · Estimate: 6 d · Depends on: VELA-2204

As a CHRO, Vela prepares the calibration session: distribution, outliers, adjustment proposals that the committee approves.

Acceptance criteria
- Calibration grid, ratings moved with a reason, history.

Starter code
```sql
select rating, count(*) from perf.review where campaign_id = :c group by rating order by rating;
```

Dev tips
- Reuse src/pages/Calibration.tsx from the mockup.

### VELA-2206 Professional pathway interview (France)
Priority: P1 · Release: R4 · Estimate: 3 d · Depends on: VELA-2202

As HR in France, Vela schedules professional pathway interviews (French legal requirement) according to current law (first year then every 4 years, a review every 8 years, mid-career and pre-60 cases) with the 5 legal topics.

Acceptance criteria
- Due dates computed per person, compliant template form, alert before the due date.

Starter code
```sql
select person_id from vela.employment e where country = 'FR' and next_career_review_due(e.id) between current_date and current_date + 60;
```

Dev tips
- Check the law in force at development time (reform of 24 Oct 2025, article L6315-1).

### VELA-2207 Continuous feedback
Priority: P2 · Release: R4 · Estimate: 4 d · Depends on: VELA-2101

As an employee, I request or give feedback at any time, with Vela helping me word it.

Acceptance criteria
- Feedback private or shared with the manager, can be linked to an objective, visible in the next performance review.

Starter code
```sql
create table perf.feedback (id uuid primary key default gen_random_uuid(), tenant_id uuid not null default vela.current_tenant(),
  from_person uuid, to_person uuid, objective_id uuid, body text, shared_with_manager boolean default false, created_at timestamptz default now());
```

Dev tips
- Wording help at the standard tier, with a "more factual" option.

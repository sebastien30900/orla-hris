# E06 Organization and job architecture

Release: R1 Core HR and assistant. Goal: describe the company (entities, sites, departments, jobs, grades) once, properly, preferably in conversation.

### VELA-0601 Legal entities, sites and cost centers
Priority: P0 · Release: R1 · Estimate: 4 d · Depends on: VELA-0201

As an HRIS Admin, I want to declare Orféo SAS (France) and Orfeo Ltd (United Kingdom), their sites and cost centers, so that every contract has a country, a currency and rules.

Acceptance criteria
- CRUD through the API and the interface, stable codes, ISO country and ISO currency.
- By voice: "Add a site in London attached to Orfeo Ltd".

Starter code
```ts
app.post('/v1/legal-entities', { schema: { operationId: 'createLegalEntity', tags: ['Organisation'],
  body: z.object({ code: z.string(), name: z.string(), countryCode: z.string().length(2), currency: z.string().length(3) }) },
  config: { agent: { tier: 'standard', mutating: true } }, preHandler: requirePermission('organisation.write') },
  async (req) => withTx(req.ctx, (db) => insertLegalEntity(db, req.body)));
```

Dev tips
- Load the country rules template when the entity is created (VELA-1601).

### VELA-0602 Effective-dated organization tree
Priority: P0 · Release: R1 · Estimate: 5 d · Depends on: VELA-0601, VELA-0303

As a CHRO, I want to create, rename, move or merge departments at an effective date, so that I can prepare a reorganization in advance.

Acceptance criteria
- org_unit and org_unit_version (already migrated), reading the tree at a given date, history.
- Merger: the absorbed unit is deactivated at the date, its positions are attached to the target unit (dryRun shows the list).

Starter code
```sql
with recursive tree as (
  select org_unit_id, name, parent_id, 1 as depth from vela.org_unit_version
  where parent_id is null and valid_from <= :at and :at < valid_to
  union all
  select v.org_unit_id, v.name, v.parent_id, t.depth + 1 from vela.org_unit_version v
  join tree t on v.parent_id = t.org_unit_id where v.valid_from <= :at and :at < v.valid_to
) select * from tree;
```

Dev tips
- The merger is a REORG event that groups several writes in a single transaction and a single message to approve.

### VELA-0603 Job families, job profiles, grades and ranges
Priority: P0 · Release: R1 · Estimate: 5 d · Depends on: VELA-0601

As a C&B lead, I want a simple job architecture (family, job profile, grade) with pay ranges per country.

Acceptance criteria
- CRUD for job_family, job_profile, grade, effective-dated pay_range; translated labels.
- Prefill proposed by Vela from an industry template (SaaS, manufacturing, retail), to be approved.

Starter code
```sql
select g.code, r.country_code, r.min_amount, r.mid_amount, r.max_amount
from vela.grade g join vela.pay_range r on r.grade_id = g.id
where :at between r.valid_from and r.valid_to - 1 order by g.level;
```

Dev tips
- The grade level drives the CEO approval threshold: make it visible on the grades screen.

### VELA-0604 Job description written with Vela
Priority: P2 · Release: R3 · Estimate: 3 d · Depends on: VELA-0603, VELA-1101

As an HRBP, I want a job description to be proposed from the job profile, the grade and a few words, then reused in the job posting.

Acceptance criteria
- Proposal in English and French, editable, stored in job_profile.description.

Starter code
```ts
const res = await complete(db, { tier: 'standard', feature: 'job.description', system: JD_PROMPT,
  messages: [{ role: 'user', content: JSON.stringify({ profile, grade, notes }) }] }, who);
```

Dev tips
- Prompt versioned in the repository and covered by the evaluation suite (VELA-1107).

# E19 Recruiting

Release: R3. From need to hire, with no re-keying: recruiting starts from a position and ends with the creation of the contract that triggers onboarding.

### VELA-1901 Hiring request from a position
Priority: P0 · Release: R3 · Estimate: 3 d · Depends on: VELA-0702

As a manager, I request a hire for a vacant position; once approved, it is assigned to a recruiter.

Acceptance criteria
- One requisition per position (or several identical positions grouped together), status, assigned recruiter, target date.
- The position shows as "to be hired" in the org chart.

Starter code
```sql
create table recruiting.requisition (id uuid primary key default gen_random_uuid(), tenant_id uuid not null default vela.current_tenant(),
  position_ids uuid[] not null, recruiter_person_id uuid, hiring_manager_person_id uuid not null,
  status text not null default 'open' check (status in ('draft','open','on_hold','filled','cancelled')), target_date date);
```

Dev tips
- The recruiter only sees their own requisitions: a specific scope, not the reporting line.

### VELA-1902 Job ad written with Vela, one ad for several positions
Priority: P0 · Release: R3 · Estimate: 5 d · Depends on: VELA-1901, VELA-0604

As a recruiter, I generate the job ad from the job profile and a template, in English and French, with a salary range taken from the pay range.

Acceptance criteria
- Job ad templates per tenant, standard tier generation, editing, versions.
- Check for non-discriminatory language and the country's legal notices.

Starter code
```ts
const ad = await complete(db, { tier: 'standard', feature: 'recruiting.job_ad', system: AD_PROMPT,
  messages: [{ role: 'user', content: JSON.stringify({ profile, band, template, lang }) }] }, who);
```

Dev tips
- EU pay transparency rules require a salary range to be shown: add the field now.

### VELA-1903 Multiposting
Priority: P1 · Release: R3 · Estimate: 6 d · Depends on: VELA-1902

As a recruiter, I publish to the careers page and job boards in one click, and I see where candidates come from.

Acceptance criteria
- Careers page hosted by Vela, standard XML feed, connector to a multiposting aggregator.
- Source of each application recorded.

Starter code
```ts
app.get('/careers/:tenant/jobs.xml', async (req, reply) => reply.type('application/xml').send(toJobFeed(await openJobs(req.params.tenant))));
```

Dev tips
- Use an aggregator at first rather than direct connectors one by one.

### VELA-1904 Candidate tracking
Priority: P0 · Release: R3 · Estimate: 8 d · Depends on: VELA-1901

As a recruiter, I track candidates by stage (Applied, Shortlisted, Interview, Offer, Hired, Rejected), with drag and drop or by voice, with seen or unseen status and a rating from 1 to 5.

Acceptance criteria
- Configurable stages, moved by drag and drop and by saying "move Inès Royer to shortlisted".
- Seen or unseen per recruiter, ratings and comments, parsed CV (fields extracted by the fast tier).

Starter code
```sql
create table recruiting.application (id uuid primary key default gen_random_uuid(), tenant_id uuid not null default vela.current_tenant(),
  requisition_id uuid not null, candidate_id uuid not null, stage text not null default 'applied',
  rating smallint check (rating between 1 and 5), source text, seen_by uuid[] not null default '{}', created_at timestamptz default now());
```

Dev tips
- There is no AI rating: the AI summarizes and compares against the need, the rating stays human (AI Act, VELA-0506).

### VELA-1905 Interviews: time slots and dictated scorecard
Priority: P0 · Release: R3 · Estimate: 6 d · Depends on: VELA-1904, VELA-1201

As a recruiter, I send the candidate the manager's free slots; after the interview, I dictate my scorecard and Vela files it into the assessment grid.

Acceptance criteria
- Reads Google or Microsoft availability, sends the invitation and a reminder.
- Interview scorecard structured by competency, dictated then reviewed.

Starter code
```ts
const free = await calendar.freeBusy({ people: [managerEmail], from, to });
const slots = proposeSlots(free, { durationMin: 45, count: 5, workingHours: [9, 18] });
```

Dev tips
- Calendar connection through a service account with delegation, managed by the customer's CIO.

### VELA-1906 Update for the hiring manager
Priority: P1 · Release: R3 · Estimate: 3 d · Depends on: VELA-1905

As a recruiter, I say "Send an update to the hiring manager" and Vela prepares a message with the advanced candidates, interview notes and CV links, which I review before sending.

Acceptance criteria
- Standard tier draft, reviewed and sent by the recruiter; the manager's reply is attached to the requisition.

Starter code
```ts
const draft = await complete(db, { tier: 'standard', feature: 'recruiting.update', system: UPDATE_PROMPT,
  messages: [{ role: 'user', content: JSON.stringify(shortlist) }] }, who);
```

Dev tips
- Nothing is sent without a human click.

### VELA-1907 Hiring and bulk rejections
Priority: P0 · Release: R3 · Estimate: 5 d · Depends on: VELA-1904, VELA-0801

As a recruiter, I move a candidate to hired, which creates the person, the contract and the assignment, and I send rejections to the others in one go.

Acceptance criteria
- Hire: call to POST /v1/hires with the candidate's data, candidate.hired event then employee.hired, onboarding started.
- Personalized bulk rejections; the job ad stays open if positions remain.

Starter code
```ts
on('candidate.hired', async (e) => callOp(app, systemCtx(e.tenantId), ops.createHire, { body: toHire(e.data) }, false));
```

Dev tips
- The offered compensation feeds the benchmark (E26) with the candidate's consent.

### VELA-1908 Talent pool and internal mobility
Priority: P2 · Release: R3 · Estimate: 6 d · Depends on: VELA-1904, VELA-1401

As a recruiter, Vela suggests candidates from the talent pool and internal employees who match the job.

Acceptance criteria
- Matching by skills and history, with an explanation for each suggestion; an employee is only suggested if they have turned on their mobility visibility.

Starter code
```sql
select c.id from recruiting.candidate c where c.pool_consent_until > current_date
order by similarity(c.skills_text, :job_text) desc limit 20;
```

Dev tips
- External sourcing (LinkedIn) goes through the partner's official integrations, never through scraping.

### VELA-1909 Candidate GDPR
Priority: P0 · Release: R3 · Estimate: 2 d · Depends on: VELA-1904, VELA-0503

As a candidate, I am informed about how my data and AI are used, and my data is deleted after 2 years unless I agree to join the talent pool.

Acceptance criteria
- Notices on the application form, dated talent pool consent, automatic purge.

Starter code
```sql
update recruiting.candidate set anonymized_at = now(), email = null, phone = null, cv_key = null
where last_activity < now() - interval '24 months' and (pool_consent_until is null or pool_consent_until < current_date);
```

Dev tips
- Have the notices validated by the first customer's DPO.
